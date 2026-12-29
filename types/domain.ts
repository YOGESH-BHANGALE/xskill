export type Role = "candidate" | "recruiter" | "reviewer" | "admin";
export type Locale = "en" | "mr";

export const EVENT_TYPES = [
  "session_marker",
  "error_observed",
  "debug_inspection",
  "code_edit",
  "test_run",
  "command_run",
  "version_commit",
  "idle",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type ClaimOutcome = "supported" | "needs_context" | "flagged" | "rejected";
export type EvidenceRole = "failing_test" | "edit" | "passing_test" | "supporting" | "flagged";
export type Confidence = "low" | "medium" | "high";

export const PURPOSES = ["job_application", "internship", "freelance_work", "personal_record"] as const;
export type Purpose = (typeof PURPOSES)[number];

export const IDENTITY_FIELDS = ["full_name", "email", "phone", "location", "college"] as const;
export type IdentityField = (typeof IDENTITY_FIELDS)[number];
export type SharedIdentity = Partial<Record<IdentityField, string | null>>;

/** One deterministic validation rule and its result. */
export interface ValidationCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
  eventRefs: string[];
}

export interface CardEvidence {
  eventId: string;
  seq: number;
  type: EventType;
  role: EvidenceRole;
  occurredAt: string;
  testId?: string;
  result?: "pass" | "fail";
}

/** What the candidate reviews before approving. */
export interface CardContent {
  title: string;
  skillSlugs: string[];
  claim: string;
  summary: { en: string; mr: string };
  outcome: ClaimOutcome;
  humanReviewed: boolean;
  evidence: CardEvidence[];
  checks: { id: string; label: string; passed: boolean }[];
  limitations: string[];
}

/** Exactly what is signed. Contains no identity data by construction. */
export interface CardPayload extends Omit<CardContent, "outcome"> {
  type: "xskill.skill-card";
  schemaVersion: 1;
  cardId: string;
  version: number;
  issuer: string;
  subjectRef: string;
  outcome: "supported";
  synthetic: boolean;
  issuedAt: string;
  expiresAt: string | null;
  keyId: string;
}

export type VerificationResult =
  | "valid"
  | "invalid_signature"
  | "revoked"
  | "expired"
  | "review_pending"
  | "evidence_incomplete"
  | "not_issued";
