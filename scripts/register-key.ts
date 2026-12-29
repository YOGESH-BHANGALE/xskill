/** Publishes the public half of SIGNING_PRIVATE_KEY to the key registry. Run once per new key. */
import { getSigner } from "@/lib/crypto/issuer";
import { env } from "@/lib/env";
import { rpc } from "@/lib/supabase/server";

const signer = getSigner();
rpc("register_key", { p_actor: null, p_key: signer.keyId, p_public: signer.publicKey, p_issuer: env().ISSUER_NAME }).then(
  () => {
    console.log(`Registered ${signer.keyId}`);
    process.exit(0);
  },
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
