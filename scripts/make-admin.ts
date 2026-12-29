/** Grants the first administrator role: npm run make-admin -- person@example.com */
import { serviceClient } from "@/lib/supabase/server";

async function main() {
  const email = process.argv[2]?.toLowerCase();
  if (!email) throw new Error("Usage: npm run make-admin -- <email>");
  const { data, error } = await serviceClient().from("candidate_identities").select("user_id").eq("email", email).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("No account with that email address.");
  const res = await serviceClient().from("user_roles").upsert({ user_id: data.user_id, role: "admin" }, { onConflict: "user_id,role" });
  if (res.error) throw new Error(res.error.message);
  await serviceClient().from("audit_logs").insert({ action: "role.granted", entity_type: "user", entity_id: data.user_id, metadata: { role: "admin", via: "script" } });
  console.log(`${email} is now an administrator.`);
}
main().then(() => process.exit(0), (e) => {
  console.error(e.message);
  process.exit(1);
});
