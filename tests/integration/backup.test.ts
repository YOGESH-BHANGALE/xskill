import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { beforeAll, describe, expect, it } from "vitest";
import { getSigner } from "@/lib/crypto/issuer";
import { verifySignedRecord } from "@/lib/crypto/signing";
import { NOT_BACKED_UP, newBackupKey, restore, seal, TABLES, takeBackup, unseal, type Backup } from "../../scripts/lib/backup";
import { asDatabaseOwner, employer, person, registerKey, signedCard } from "../helpers/world";

let backup: Backup;
let cardId: string;
beforeAll(async () => {
  await registerKey();
  const [owner] = await Promise.all([person("candidate"), employer()]);
  ({ cardId } = await signedCard(owner));
  backup = await takeBackup();
});

/** A second, empty project in the same database server, with the migrations applied. */
async function emptyProject<T>(work: (db: pg.Client) => Promise<T>): Promise<T> {
  const name = `restore_${process.pid}_${Date.now()}`;
  await asDatabaseOwner((db) => db.query(`create database ${name}`));
  const db = new pg.Client({ connectionString: `postgres://postgres:postgres@127.0.0.1:54422/${name}` });
  await db.connect();
  try {
    const setup = readFileSync("scripts/local-stack/bootstrap.sql", "utf8").split("\n").filter((l) => !l.startsWith("create role")).join("\n"); // roles are shared by the server
    await db.query(setup);
    for (const f of readdirSync("supabase/migrations").sort()) await db.query(readFileSync(`supabase/migrations/${f}`, "utf8"));
    return await work(db);
  } finally {
    await db.end();
    await asDatabaseOwner((o) => o.query(`drop database ${name}`));
  }
}

describe("backup and restore", () => {
  it("covers every table, with the right key", async () => {
    const { rows } = await asDatabaseOwner((db) => db.query(
      `select c.relname as t, array_agg(a.attname::text order by array_position(i.indkey::int[], a.attnum::int)) as k from pg_class c
       join pg_index i on i.indrelid = c.oid and i.indisprimary join pg_attribute a on a.attrelid = c.oid and a.attnum = any (i.indkey)
       where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' group by c.relname`));
    const actual = Object.fromEntries(rows.filter((r) => !NOT_BACKED_UP.includes(r.t)).map((r) => [r.t, r.k]));
    expect(TABLES).toEqual(actual);
  });
  it("reads more rows than one page holds", async () => {
    const who = backup.logins[0]!.id;
    await asDatabaseOwner((db) => db.query("insert into public.notifications (user_id, title) select $1, 'Page test' from generate_series(1, 2100)", [who]));
    const again = await takeBackup();
    expect(new Set(again.tables.notifications!.filter((n) => n.title === "Page test").map((n) => n.id)).size).toBe(2100);
  });
  it("hides the content and refuses a wrong key or a changed file", () => {
    const key = newBackupKey();
    const file = seal(backup, key);
    expect(file.includes("@test.example")).toBe(false);
    expect(unseal(file, key)).toEqual(backup);
    expect(() => unseal(file, newBackupKey())).toThrow("could not be opened");
    file[file.length - 1]! ^= 1;
    expect(() => unseal(file, key)).toThrow("could not be opened");
  });
  it("brings everything back into an empty project, with valid signatures and working locks", async () => {
    await emptyProject(async (db) => {
      await restore(db, unseal(seal(backup, "A".repeat(43) + "="), "A".repeat(43) + "="));
      for (const table of Object.keys(TABLES)) {
        const { rows } = await db.query(`select to_jsonb(t) as r from public.${table} t`);
        const sorted = (list: unknown[]) => list.map((r) => JSON.stringify(Object.entries(r as object).sort(([a], [b]) => a.localeCompare(b)))).sort();
        expect(sorted(rows.map((x) => x.r)), table).toEqual(sorted(backup.tables[table]!));
      }
      const { rows: [v] } = await db.query("select payload, payload_hash, signature, key_id from public.skill_card_versions where card_id = $1 and status = 'signed'", [cardId]);
      const s = getSigner();
      const check = verifySignedRecord({ payload: v.payload, payloadHash: v.payload_hash, signature: v.signature, keyId: v.key_id }, { keyId: s.keyId, publicKey: s.publicKey, status: "active", issuerName: "Test Issuer" });
      expect(check.valid).toBe(true);
      await expect(db.query("update public.skill_card_versions set payload = '{}' where card_id = $1", [cardId])).rejects.toThrow();
      await expect(restore(db, backup)).rejects.toThrow("already has accounts");
    });
  }, 60_000);
});
