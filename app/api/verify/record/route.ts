import { route } from "@/lib/api/handler";
import { verifyRecordSchema } from "@/lib/validation/schemas";
import { verifyRecord } from "@/services/verification/service";

/** Checks a record supplied by the caller. Nothing is stored. */
export const POST = route({ auth: "public", body: verifyRecordSchema, limit: { name: "verify-record", max: 60, windowSeconds: 60 } }, ({ body }) => verifyRecord(body));
