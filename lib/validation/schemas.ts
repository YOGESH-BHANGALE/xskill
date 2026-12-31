import { z } from "zod";
import { EVENT_TYPES, IDENTITY_FIELDS, PURPOSES } from "@/types/domain";

/** Shared by forms in the browser and handlers on the server. */
const text = (min: number, max: number, label: string) =>
  z.string().trim().min(min, min === 1 ? `${label} is required.` : `${label} needs at least ${min} characters.`).max(max, `${label} can have at most ${max} characters.`);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`).optional().default("");
/** Expiry is chosen as a number of days; the server turns it into a date. */
const expiryDays = z.number().int().min(1).max(730).nullable();
const fields = z.array(z.enum(IDENTITY_FIELDS)).max(5);

export const password = z.string().min(10, "Use at least 10 characters.").max(128, "Use at most 128 characters.").refine((v) => new Set(v).size >= 3, "Use a password that is harder to guess.");
export const loginSchema = z.object({ email: z.email("Enter a valid email address."), password: z.string().min(1, "Enter your password.") });
export const registerSchema = z.object({
  fullName: text(2, 120, "Name"),
  email: z.email("Enter a valid email address."),
  password,
  role: z.enum(["candidate", "recruiter"]),
});
export const forgotSchema = z.object({ email: z.email("Enter a valid email address.") });
export const resetSchema = z.object({ password, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords do not match." });
export const changePasswordSchema = z
  .object({ current: z.string().min(1, "Enter your current password."), password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords do not match." })
  .refine((v) => v.password !== v.current, { path: ["password"], message: "Choose a password you have not used here before." });
export type ChangePassword = z.infer<typeof changePasswordSchema>;

export const consentSchema = z.discriminatedUnion("granted", [
  z.object({ granted: z.literal(false) }),
  z.object({
    granted: z.literal(true),
    purpose: z.enum(PURPOSES, "Choose a purpose."),
    eventTypes: z.array(z.enum(EVENT_TYPES)).min(1, "Choose at least one event type."),
  }),
]);
export const contextSchema = z.discriminatedUnion("declined", [
  z.object({ declined: z.literal(true) }),
  z.object({ declined: z.literal(false), body: text(10, 2000, "Context") }),
]);
export const createCardSchema = z.object({ claimId: z.uuid(), expiresInDays: expiryDays });
export const approveSchema = z.object({ version: z.number().int().positive(), approve: z.boolean() });
export const signSchema = z.object({ version: z.number().int().positive() });
export const correctionSchema = z.object({ note: text(10, 600, "Note") });
export const shareSchema = z.object({ label: text(1, 80, "Label"), expiresInDays: expiryDays });
export const revokeCardSchema = z.object({ reason: optionalText(300) });
export const listingSchema = z.object({ listed: z.boolean() });
export const grantSchema = z.object({ cardId: z.uuid(), orgId: z.uuid("Choose an employer."), fields, expiresInDays: expiryDays });
export const accessRequestSchema = z.object({ cardId: z.uuid(), fields: fields.min(1, "Choose at least one detail."), message: text(10, 600, "Message") });
export const respondSchema = z.object({ approve: z.boolean(), fields, expiresInDays: expiryDays });
export const appealSchema = z.object({ caseId: z.uuid(), reason: text(20, 2000, "Reason") });
export const decisionSchema = z
  .object({
    decision: z.enum(["support", "correct", "reject", "request_context"]),
    reason: text(10, 2000, "Reason"),
    correctedText: optionalText(600),
    correctedTextMr: optionalText(600),
  })
  .refine((v) => v.decision !== "correct" || v.correctedText.length >= 10, { path: ["correctedText"], message: "Write the corrected claim." });
/** For ?page= in a URL. Anything odd means the first page. */
export const pageNumber = z.coerce.number().int().min(1).max(500).catch(1);
export const searchSchema = z.object({
  q: z.string().trim().max(80).catch(""),
  category: z.string().regex(/^[a-z0-9-]{2,60}$/).optional().catch(undefined),
  state: z.enum(["signed", "review_pending", "expired"]).optional().catch(undefined),
  evidence: z.enum(EVENT_TYPES).optional().catch(undefined),
  page: pageNumber,
});
export const verifyRecordSchema = z.object({
  payload: z.record(z.string(), z.unknown()),
  payloadHash: z.string().max(128),
  signature: z.string().max(256),
  keyId: z.string().max(64),
});
export const profileSchema = z.object({
  headline: optionalText(160),
  locale: z.enum(["en", "mr"]),
  full_name: optionalText(120),
  phone: optionalText(32).refine((v) => /^[+\d][\d ()./-]{4,}$|^$/.test(v), "Enter a phone number, for example +91 98765 43210."),
  location: optionalText(120),
  college: optionalText(160),
});
export const organisationSchema = z.object({
  name: text(2, 120, "Name"),
  website: z.union([z.literal(""), z.url({ protocol: /^https?$/, message: "Enter a full address, such as https://example.com." }).max(200)]).default(""),
  industry: optionalText(80),
  description: optionalText(600),
});
export const categorySchema = z.object({
  action: z.literal("save_category"), id: z.uuid().nullable(), slug: z.string().regex(/^[a-z0-9-]{2,60}$/, "Use lowercase letters, numbers and hyphens."),
  name: text(2, 80, "Name"), nameMr: text(2, 80, "Marathi name"), description: optionalText(300), active: z.boolean(),
});
export const adminSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("set_role"), userId: z.uuid(), role: z.enum(["candidate", "recruiter", "reviewer", "admin"]), grant: z.boolean() }),
  z.object({ action: z.literal("set_user_status"), userId: z.uuid(), status: z.enum(["active", "suspended"]) }),
  z.object({ action: z.literal("set_org_status"), orgId: z.uuid(), status: z.enum(["pending", "verified", "suspended"]) }),
  categorySchema,
  z.object({ action: z.literal("set_source"), sourceId: z.string().max(40), enabled: z.boolean() }),
  z.object({ action: z.literal("save_ai"), provider: z.enum(["auto", "template", "groq", "ollama", "openai-compatible", "anthropic"]), model: z.string().trim().max(80).regex(/^[\w.:/-]*$/, "Use the model name only.") }),
  z.object({ action: z.literal("save_platform"), defaultCardExpiryDays: z.number().int().min(1).max(730), registrationOpen: z.boolean() }),
  z.object({ action: z.literal("register_key") }),
  z.object({ action: z.literal("set_key_status"), keyId: z.string().max(64), status: z.enum(["active", "retired", "revoked"]) }),
]);
export type AdminAction = z.infer<typeof adminSchema>;
