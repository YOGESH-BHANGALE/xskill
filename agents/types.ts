import type { ClaimOutcome, Confidence, EventType, EvidenceRole, ValidationCheck } from "@/types/domain";

/** What a session source hands over. Untrusted, and may contain personal data. */
export interface RawSessionEvent {
  id: string;
  seq: number;
  type: string;
  at: string;
  [extra: string]: unknown;
}

export type EventData = Partial<{
  testId: string;
  result: "pass" | "fail";
  durationMs: number;
  /** Hash of the test itself, if the source sends one. A changed test is not the same test. */
  definition: string;
  target: "source" | "test" | "config";
  linesAdded: number;
  linesRemoved: number;
  errorCode: string;
  inspection: "breakpoint" | "log" | "query" | "trace";
  command: "lint" | "build" | "typecheck" | "install" | "other";
  exitCode: number;
  filesChanged: number;
  seconds: number;
  marker: "start" | "end";
}>;

/** The only event shape the rest of the system ever sees or stores. */
export interface SessionEvent {
  eventId: string;
  seq: number;
  type: EventType;
  occurredAt: string;
  data: EventData;
  fingerprint: string;
}

export interface NormalisationStats {
  received: number;
  kept: number;
  duplicatesRemoved: number;
  outsideConsent: number;
  unrecognised: number;
  fieldsRemoved: string[];
}

/** The task a session was about, in controlled vocabulary (no free text). */
export interface SessionTask {
  issueCode: string;
  targetTestId: string | null;
}

export interface EvidenceRef {
  eventId: string;
  role: EvidenceRole;
}

/** The one thing the source could be asked for. */
export interface WantedItem {
  type: EventType;
  testId: string;
}

export interface ClaimCandidate {
  key: "primary" | "testing" | "investigation";
  targetTestId: string | null;
  evidence: EvidenceRef[];
  /** Human-readable descriptions of evidence the claim needs and does not have. */
  missing: string[];
  wanted: WantedItem | null;
}

export interface EvidenceReport {
  candidates: ClaimCandidate[];
}

export interface ClaimText {
  title: string;
  skillSlugs: string[];
  claim: string;
  /** Used instead of `claim` when the evidence does not reach the full statement. */
  narrowedClaim: { en: string; mr: string };
  summaryEn: string;
  summaryMr: string;
  limitations: string[];
}

export interface AuthenticityFlag {
  code: string;
  reason: string;
  eventRefs: string[];
  confidence: Confidence;
  uncertainty: string;
  innocentExplanation: string;
  nextStep: string;
}

export interface ValidationReport {
  outcome: Exclude<ClaimOutcome, "rejected">;
  checks: ValidationCheck[];
  missingItem: string | null;
}

export interface ProcessedClaim {
  title: string;
  skillSlugs: string[];
  draftedText: string;
  claimText: string;
  summaryEn: string;
  summaryMr: string;
  outcome: ValidationReport["outcome"];
  checks: ValidationCheck[];
  limitations: string[];
  missingItem: string | null;
  evidence: (EvidenceRef & { result: "accepted" | "questioned" })[];
  flags: AuthenticityFlag[];
}

export interface Investigation {
  source: "ai" | "rules";
  /** The views of the record the model chose to open, in order. */
  looked: string[];
  finding: string | null;
  question: { en: string; mr: string } | null;
  note?: string;
}

export interface WorkflowStep {
  agent: "evidence" | "authenticity" | "investigator" | "skill" | "validation";
  summary: string;
  ms: number;
  finding?: string | null;
  question?: { en: string; mr: string } | null;
}

export interface WorkflowResult {
  run: { engine: string; provider: string; model: string | null; steps: WorkflowStep[]; startedAt: string; finishedAt: string };
  events: SessionEvent[];
  stats: NormalisationStats;
  claims: ProcessedClaim[];
}
