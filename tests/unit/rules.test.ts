import { describe, expect, it } from "vitest";
import { homeFor } from "@/lib/auth/session";
import { fromDbError } from "@/lib/errors";
import { adminSchema, decisionSchema, grantSchema, registerSchema, searchSchema } from "@/lib/validation/schemas";
import { AnthropicProvider, createProvider } from "@/services/ai/provider";
import { isLive } from "@/services/permissions/service";
import { evaluate, type VerificationFacts } from "@/services/verification/evaluate";
import { translate } from "@/lib/i18n/translate";

const ok = { valid: true, keyTrusted: true, hashMatches: true, signatureMatches: true, computedHash: "" };
const facts = (o: Partial<VerificationFacts> = {}): VerificationFacts => ({ signature: ok, cardStatus: "signed", expiresAt: null, claimOutcome: "supported", underReview: false, ...o });

describe("verification result", () => {
  it.each([
    ["everything is in order", {}, "valid"],
    ["evidence was deleted after signing", { claimOutcome: null }, "valid"],
    ["the signature fails", { signature: { ...ok, valid: false } }, "invalid_signature"],
    ["the signature fails on a revoked card", { signature: { ...ok, valid: false }, cardStatus: "revoked" }, "invalid_signature"],
    ["the card is revoked", { cardStatus: "revoked" }, "revoked"],
    ["the card has expired", { expiresAt: "2020-01-01T00:00:00Z" }, "expired"],
    ["the claim is under review", { underReview: true }, "review_pending"],
    ["the claim is flagged and unsigned", { signature: null, cardStatus: "draft", claimOutcome: "flagged" }, "review_pending"],
    ["evidence is missing", { signature: null, cardStatus: "draft", claimOutcome: "needs_context" }, "evidence_incomplete"],
    ["the card was never signed", { signature: null, cardStatus: "draft" }, "not_issued"],
    ["a reviewer later rejected the claim", { claimOutcome: "rejected" }, "review_pending"],
  ] as const)("when %s", (_, change, expected) => expect(evaluate(facts(change as Partial<VerificationFacts>))).toBe(expected));
});

describe("access grants", () => {
  const now = Date.parse("2026-06-01T00:00:00Z");
  it("are live only while unrevoked and unexpired", () => {
    expect(isLive({ revoked_at: null, expires_at: null }, now)).toBe(true);
    expect(isLive({ revoked_at: null, expires_at: "2026-06-02T00:00:00Z" }, now)).toBe(true);
    expect(isLive({ revoked_at: null, expires_at: "2026-05-31T00:00:00Z" }, now)).toBe(false);
    expect(isLive({ revoked_at: "2026-05-01T00:00:00Z", expires_at: null }, now)).toBe(false);
  });
  it("accept known identity fields only", () => {
    const base = { cardId: crypto.randomUUID(), orgId: crypto.randomUUID(), expiresInDays: null };
    expect(grantSchema.safeParse({ ...base, fields: ["full_name"] }).success).toBe(true);
    expect(grantSchema.safeParse({ ...base, fields: ["encrypted_password"] }).success).toBe(false);
  });
});

describe("input validation", () => {
  it("does not accept privileged roles at registration", () => {
    const base = { fullName: "A Person", email: "a@example.com", password: "long enough pw" };
    expect(registerSchema.safeParse({ ...base, role: "candidate" }).success).toBe(true);
    for (const role of ["admin", "reviewer"]) expect(registerSchema.safeParse({ ...base, role }).success).toBe(false);
  });
  it("needs text for a corrected claim", () => {
    const base = { decision: "correct", reason: "Scope was too wide" };
    expect(decisionSchema.safeParse(base).success).toBe(false);
    expect(decisionSchema.safeParse({ ...base, correctedText: "A narrower statement." }).success).toBe(true);
  });
  it("ignores malformed search filters", () => expect(searchSchema.parse({ state: "x", page: "-4", evidence: "1;drop" })).toEqual({ q: "", page: 1 }));
  it("refuses unknown admin actions", () => expect(adminSchema.safeParse({ action: "drop_tables" }).success).toBe(false));
});

describe("errors and routing", () => {
  it("maps database codes and hides unknown ones", () => {
    expect(fromDbError({ code: "XS403", message: "No." })).toMatchObject({ status: 403 });
    expect(fromDbError({ code: "42P01", message: "relation x" })).not.toHaveProperty("status");
  });
  it("sends people to the right area", () => {
    expect(homeFor({ roles: [], onboarded: false })).toBe("/onboarding");
    expect(homeFor({ roles: ["candidate"], onboarded: false })).toBe("/onboarding");
    expect(homeFor({ roles: ["candidate"], onboarded: true })).toBe("/dashboard");
    expect(homeFor({ roles: ["candidate", "admin"], onboarded: false })).toBe("/admin");
  });
});

describe("AI provider factory", () => {
  it("falls back to standard wording when a provider is not configured", () => {
    expect(createProvider("template", null, {})).toBeNull();
    expect(createProvider("anthropic", null, {})).toBeNull();
    expect(createProvider("openai-compatible", null, { openAiUrl: "http://x" })).toBeNull();
    expect(createProvider("anthropic", null, { anthropicKey: "k" })).toBeInstanceOf(AnthropicProvider);
  });
});

describe("Marathi text", () => {
  it("translates counts but does not rearrange a sentence that a person wrote", () => {
    const messages = { "{0} of {1}": "{1} पैकी {0}" };
    expect(translate(messages, "3 of 4")).toBe("4 पैकी 3");
    expect(translate(messages, "Not enough of the edit is visible.")).toBe("Not enough of the edit is visible.");
  });
});
