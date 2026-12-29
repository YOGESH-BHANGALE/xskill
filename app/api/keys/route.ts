import { route } from "@/lib/api/handler";
import { listTrustedKeys } from "@/lib/crypto/issuer";

/** Public keys, so anyone can check a signature without this site. */
export const GET = route({ auth: "public" }, listTrustedKeys);
