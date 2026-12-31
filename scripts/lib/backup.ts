import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import type pg from "pg";
import { serviceClient } from "@/lib/supabase/server";

/** Every table with its key columns, parents before children. rate_limits is left out: it only holds counters. */
export const TABLES: Record<string, string[]> = {
  profiles: ["id"], candidate_identities: ["user_id"], user_roles: ["id"], employer_organisations: ["id"], employer_members: ["id"],
  skill_categories: ["id"], skills: ["id"], session_sources: ["id"], system_settings: ["key"], signing_public_keys: ["id"], connected_accounts: ["id"],
  candidate_sessions: ["id"], session_consents: ["id"], session_events: ["id"], workflow_runs: ["id"], workflow_threads: ["session_id"],
  skill_claims: ["id"], claim_evidence_links: ["id"], authenticity_flags: ["id"], claim_contexts: ["id"],
  skill_cards: ["id"], skill_card_versions: ["id"], card_share_links: ["id"], access_requests: ["id"], employer_access_grants: ["id"], identity_access_events: ["id"],
  review_cases: ["id"], appeals: ["id"], reviewer_decisions: ["id"], rejected_work: ["candidate_id", "work_hash"],
  notifications: ["id"], audit_logs: ["id"], verification_events: ["id"],
};
export const NOT_BACKED_UP = ["rate_limits"];

type Row = Record<string, unknown>;
interface Login {
  id: string; email: string | null; email_confirmed_at: string | null; app_metadata: Row; user_metadata: Row; created_at: string;
  identities: { provider: string; provider_id: string; identity_data: Row; created_at: string | null }[];
}
export interface Backup { format: 1; takenAt: string; logins: Login[]; tables: Record<string, Row[]> }

const PAGE = 1000; // the most that the database's web interface returns at once

async function readTable(table: string, keys: string[]): Promise<Row[]> {
  const all: Row[] = [];
  for (;;) {
    let q = serviceClient().from(table).select("*");
    for (const k of keys) q = q.order(k);
    const last = all.at(-1);
    // Continuing after the last key, so that rows added meanwhile cannot shift a page.
    const { data, error } = await (last && keys.length === 1 ? q.gt(keys[0]!, last[keys[0]!] as string).limit(PAGE) : q.range(all.length, all.length + PAGE - 1));
    if (error) throw new Error(`${table}: ${error.message}`);
    all.push(...(data as Row[]));
    if (data.length < PAGE) return all;
  }
}

async function readLogins(): Promise<Login[]> {
  const { admin } = serviceClient().auth;
  const out: Login[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`Logins: ${error.message}`);
    for (const u of data.users) {
      let { identities } = u;
      if (!identities?.length) { // the list may leave them out
        const one = await admin.getUserById(u.id);
        if (one.error) throw new Error(`Login: ${one.error.message}`);
        identities = one.data.user.identities;
      }
      out.push({
        id: u.id, email: u.email ?? null, email_confirmed_at: u.email_confirmed_at ?? null, app_metadata: u.app_metadata, user_metadata: u.user_metadata, created_at: u.created_at,
        identities: (identities ?? []).map((i) => ({ provider: i.provider, provider_id: String(i.identity_data?.sub ?? i.id), identity_data: i.identity_data ?? {}, created_at: i.created_at ?? null })),
      });
    }
    if (data.users.length < 200) return out;
  }
}

/** Children are read before their parents: whatever a row points to is then in the backup too. */
export async function takeBackup(): Promise<Backup> {
  const takenAt = new Date().toISOString();
  const read = new Map<string, Row[]>();
  for (const [table, keys] of Object.entries(TABLES).reverse()) read.set(table, await readTable(table, keys));
  return { format: 1, takenAt, logins: await readLogins(), tables: Object.fromEntries(Object.keys(TABLES).map((t) => [t, read.get(t)!])) };
}

// ---- the file: marker, 12 bytes nonce, 16 bytes tag, then the compressed and encrypted JSON
const MARK = Buffer.from("XSKB1");
export const newBackupKey = () => randomBytes(32).toString("base64");
function keyBytes(key: string) {
  const k = Buffer.from(key, "base64");
  if (k.length !== 32) throw new Error("BACKUP_KEY is not valid. It must be the key that npm run backup created.");
  return k;
}
export function seal(b: Backup, key: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", keyBytes(key), iv).setAAD(MARK);
  const body = Buffer.concat([c.update(gzipSync(JSON.stringify(b))), c.final()]);
  return Buffer.concat([MARK, iv, c.getAuthTag(), body]);
}
export function unseal(file: Buffer, key: string): Backup {
  if (!file.subarray(0, 5).equals(MARK)) throw new Error("This is not an Xskill backup file.");
  const d = createDecipheriv("aes-256-gcm", keyBytes(key), file.subarray(5, 17)).setAAD(MARK).setAuthTag(file.subarray(17, 33));
  let text: string;
  try {
    text = gunzipSync(Buffer.concat([d.update(file.subarray(33)), d.final()])).toString("utf8");
  } catch {
    throw new Error("The backup could not be opened. The key is wrong or the file is damaged.");
  }
  return JSON.parse(text) as Backup;
}

/**
 * Fills an empty project that has the migrations applied. It refuses a project
 * with accounts in it, and either everything arrives or nothing does.
 */
export async function restore(db: pg.Client, b: Backup): Promise<void> {
  if (b.format !== 1) throw new Error("This backup has a newer format than this version of Xskill.");
  const columns = async (schema: string, table: string) =>
    (await db.query("select column_name from information_schema.columns where table_schema = $1 and table_name = $2 and is_generated = 'NEVER' order by ordinal_position", [schema, table])).rows.map((r) => String(r.column_name));
  const fill = async (schema: string, table: string, rows: Row[]) => {
    const known = await columns(schema, table);
    const used = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    const lost = used.filter((c) => !known.includes(c));
    if (schema === "public" && lost.length) throw new Error(`${table} has no column ${lost.join(", ")}. Apply all migrations first.`);
    const list = used.filter((c) => known.includes(c)).map((c) => `"${c}"`).join(", ");
    for (let i = 0; i < rows.length; i += PAGE) {
      await db.query(`insert into ${schema}.${table} (${list}) select ${list} from jsonb_populate_recordset(null::${schema}.${table}, $1::jsonb)`, [JSON.stringify(rows.slice(i, i + PAGE))]);
    }
  };
  await db.query("begin");
  try {
    const { rows } = await db.query("select (select count(*) from auth.users)::int + (select count(*) from public.profiles)::int as n");
    if (rows[0].n > 0) throw new Error("This project already has accounts. Restore only into a new, empty project.");
    await db.query("set local session_replication_role = replica"); // records come back exactly, without triggers changing them
    await db.query(`truncate ${Object.keys(TABLES).map((t) => `public.${t}`).join(", ")}`); // the starting values from the migrations
    const blank = { instance_id: "00000000-0000-0000-0000-000000000000", aud: "authenticated", role: "authenticated", confirmation_token: "", recovery_token: "", email_change: "", email_change_token_new: "" };
    await fill("auth", "users", b.logins.map((u) => ({ ...blank, id: u.id, email: u.email, email_confirmed_at: u.email_confirmed_at, raw_app_meta_data: u.app_metadata, raw_user_meta_data: u.user_metadata, created_at: u.created_at, updated_at: u.created_at })));
    if ((await columns("auth", "identities")).includes("provider_id")) {
      for (const u of b.logins) for (const i of u.identities) {
        await db.query("insert into auth.identities (user_id, provider, provider_id, identity_data, created_at, updated_at) values ($1, $2, $3, $4, $5, $5)", [u.id, i.provider, i.provider_id, i.identity_data, i.created_at ?? u.created_at]);
      }
    }
    for (const table of Object.keys(TABLES)) await fill("public", table, b.tables[table] ?? []);
    for (const table of Object.keys(TABLES)) {
      const { rows: [c] } = await db.query(`select count(*)::int as n from public.${table}`);
      if (c.n !== (b.tables[table]?.length ?? 0)) throw new Error(`${table} is incomplete.`);
    }
    await db.query("commit");
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}
