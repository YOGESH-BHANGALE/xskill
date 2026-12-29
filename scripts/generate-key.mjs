// Prints a new Ed25519 signing key. Store the private value in your secret manager only.
import { newSigningKey } from "./local-stack/env.mjs";
const key = newSigningKey();
console.log(`SIGNING_PRIVATE_KEY="${key.privateKey}"\n# key id: ${key.keyId}`);
