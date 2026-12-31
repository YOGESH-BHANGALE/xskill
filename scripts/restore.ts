/** Puts a backup into a new, empty project: npm run backup:restore -- <file>. Needs RESTORE_DATABASE_URL and BACKUP_KEY. */
import { readFileSync } from "node:fs";
import pg from "pg";
import { restore, unseal } from "./lib/backup";

async function main() {
  const [file] = process.argv.slice(2);
  const { BACKUP_KEY, RESTORE_DATABASE_URL } = process.env;
  if (!file) throw new Error("Usage: npm run backup:restore -- <backup file>");
  if (!BACKUP_KEY || !RESTORE_DATABASE_URL) throw new Error("Set BACKUP_KEY and RESTORE_DATABASE_URL in .env.deploy first.");
  const backup = unseal(readFileSync(file), BACKUP_KEY);
  const local = ["127.0.0.1", "localhost"].includes(new URL(RESTORE_DATABASE_URL).hostname);
  // With the certificate from Supabase, Database settings, the server's identity is checked too. Without it the connection is only encrypted.
  const ca = process.env.RESTORE_CA_FILE;
  const ssl = local ? undefined : ca ? { ca: readFileSync(ca, "utf8") } : { rejectUnauthorized: false };
  const db = new pg.Client({ connectionString: RESTORE_DATABASE_URL, ssl });
  await db.connect();
  try {
    await restore(db, backup);
  } finally {
    await db.end();
  }
  console.log(`Restored the backup from ${backup.takenAt}: ${backup.logins.length} logins. People with a password need to reset it once.`);
}
main().then(() => process.exit(0), (e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
