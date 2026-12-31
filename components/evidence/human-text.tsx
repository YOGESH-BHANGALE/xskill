import { T } from "@/lib/i18n/text";
import type { CaseDetail, CaseRow } from "@/services/reviews/service";

const CORRECTION = "Candidate asked for a correction: ";

/** The system's part of a case reason is translated. What a person wrote is shown as they wrote it. */
export function CaseReason({ item }: { item: Pick<CaseRow, "kind" | "reason"> }) {
  if (item.kind === "correction" && item.reason.startsWith(CORRECTION)) return <><T>{CORRECTION}</T>{item.reason.slice(CORRECTION.length)}</>;
  return <T>{item.reason}</T>;
}

/** The missing item comes from the checks, unless a reviewer asked for it in their own words. */
export function MissingItem({ text, item }: { text: string; item?: Pick<CaseDetail, "reviewer_decisions"> }) {
  const written = item?.reviewer_decisions.some((d) => d.decision === "request_context" && d.reason === text);
  return written ? <>{text}</> : <T>{text}</T>;
}
