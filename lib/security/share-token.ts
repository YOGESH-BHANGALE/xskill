import { createHmac } from "node:crypto";
import { sha256Hex } from "@/lib/crypto/canonical";

/**
 * A share token is HMAC(secret, link id). The database stores only its SHA-256,
 * so a database leak does not reveal working links, while the owner can still
 * see their link and QR code again because the server can recompute it.
 */
export const shareToken = (linkId: string, secret: string) => createHmac("sha256", secret).update(`share:${linkId}`).digest("base64url");
export const hashShareToken = (token: string) => sha256Hex(token);
