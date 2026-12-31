// Writes .env.deploy for a hosted deployment. The secrets are generated here and
// never printed. An existing file is left alone: a new signing key or share-link
// secret would break cards and links that are already out in the world.
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { newSigningKey } from "./local-stack/env.mjs";

const file = ".env.deploy";
if (existsSync(file)) {
  console.log(`${file} already exists, so nothing was changed.`);
} else {
  const key = newSigningKey();
  writeFileSync(file, `# Production settings. Never commit or share this file. Keep a copy in a password manager.
# Fill in the empty values, then paste the whole file into Vercel, Settings, Environment Variables.
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_SITE_URL=
OPERATOR_NAME=
OPERATOR_CONTACT=
# Optional. Raises GitHub's hourly request limit. A token without any permissions is enough.
GITHUB_TOKEN=
# Optional. Turns the AI investigator on. Free key: https://console.groq.com/keys
GROQ_API_KEY=
ISSUER_NAME=Xskill
DEMO_MODE=false
# Set to true once a password reset email from the live site has arrived.
EMAIL_SIGNUP=false
SIGNING_PRIVATE_KEY=${key.privateKey}
SHARE_LINK_SECRET=${randomBytes(32).toString("hex")}
`, { mode: 0o600 });
  console.log(`Created ${file} with a new signing key (public ID ${key.keyId}).\nFill in the empty values next. The README, section 11, says where each one is.`);
}
