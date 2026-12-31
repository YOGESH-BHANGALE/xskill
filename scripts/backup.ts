/** Saves an encrypted copy of the whole live project on this computer: npm run backup */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { newBackupKey, seal, takeBackup, unseal } from "./lib/backup";

async function main() {
  let key = process.env.BACKUP_KEY;
  if (!key) {
    key = newBackupKey();
    appendFileSync(".env.deploy", `\n# Opens the backup files. Without it they are useless, so keep a copy in a password manager.\nBACKUP_KEY=${key}\n`);
    console.log("A new BACKUP_KEY was added to .env.deploy.");
  }
  const backup = await takeBackup();
  const folder = process.env.BACKUP_DIR || path.join(os.homedir(), "Xskill-backups");
  mkdirSync(folder, { recursive: true });
  const file = path.join(folder, `xskill-${backup.takenAt.slice(0, 19).replaceAll(":", "-")}.backup`);
  writeFileSync(file, seal(backup, key), { flag: "wx", mode: 0o600 });
  // Read back from the disk, so that "saved" means it can be opened again.
  if (JSON.stringify(unseal(readFileSync(file), key)) !== JSON.stringify(backup)) throw new Error("The saved file differs from the data. Try again.");
  const rows = Object.values(backup.tables).reduce((n, t) => n + t.length, 0);
  console.log(`Saved and checked: ${file}\n${backup.logins.length} logins, ${rows} records in ${Object.keys(backup.tables).length} tables.`);
}
main().then(() => process.exit(0), (e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
