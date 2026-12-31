// Creates .env.local for local development with freshly generated secrets.
// Existing values are never overwritten.
import { createHash, generateKeyPairSync, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { SignJWT } from "jose";

export async function mintKeys(jwtSecret) {
  const secret = new TextEncoder().encode(jwtSecret);
  const mint = (role) =>
    new SignJWT({ role, iss: "xskill-local" })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setIssuedAt()
      .setExpirationTime("5y")
      .sign(secret);
  return { anon: await mint("anon"), service: await mint("service_role") };
}

export function newSigningKey() {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const der = publicKey.export({ type: "spki", format: "der" });
  return {
    privateKey: privateKey.export({ type: "pkcs8", format: "der" }).toString("base64"),
    publicKey: der.toString("base64"),
    keyId: `xsk-${createHash("sha256").update(der).digest("hex").slice(0, 16)}`,
  };
}

export function readEnv(file) {
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, "utf8")
      .split(/\r?\n/)
      .filter((l) => /^[A-Z0-9_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
  );
}

export async function ensureEnv(file, { apiPort, appPort }) {
  const env = readEnv(file);
  const jwt = env.LOCAL_JWT_SECRET ?? randomBytes(32).toString("hex");
  const keys = await mintKeys(jwt);
  const defaults = {
    LOCAL_JWT_SECRET: jwt,
    NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${apiPort}`,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: keys.anon,
    SUPABASE_SERVICE_ROLE_KEY: keys.service,
    NEXT_PUBLIC_SITE_URL: `http://localhost:${appPort}`,
    SIGNING_PRIVATE_KEY: newSigningKey().privateKey,
    ISSUER_NAME: "Xskill Demo Issuer",
    SHARE_LINK_SECRET: randomBytes(32).toString("hex"),
    DEMO_MODE: "true",
    EMAIL_SIGNUP: "true",
    DEMO_PASSWORD: `Demo-${randomBytes(9).toString("base64url")}`,
  };
  const missing = Object.entries(defaults).filter(([k]) => !(k in env));
  if (missing.length) {
    const current = existsSync(file) ? readFileSync(file, "utf8").replace(/\s*$/, "\n") : "# Generated for local development. Do not commit.\n";
    writeFileSync(file, current + missing.map(([k, v]) => `${k}="${v}"`).join("\n") + "\n");
  }
  return { ...defaults, ...env };
}
