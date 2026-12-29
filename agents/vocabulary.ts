import type { ClaimCandidate, ClaimText, SessionTask } from "./types";

interface IssueText {
  title: string;
  skillSlugs: string[];
  claim: string;
  context: { en: string; mr: string };
  narrowed: { en: string; mr: string };
  /** The result covers a whole automated check, not one named test. */
  wholeCheck?: boolean;
  /** What this kind of evidence specifically cannot show. */
  limit: string;
}

export const ISSUES: Record<string, IssueText> = {
  duplicate_order: {
    title: "API Debugging and Retry Handling",
    skillSlugs: ["api-debugging", "retry-handling"],
    claim: "Demonstrated the ability to debug a duplicate-order issue and validate retry handling.",
    context: {
      en: "Worked on an API that could create the same order twice when a request was retried.",
      mr: "रिक्वेस्ट पुन्हा पाठवल्यावर तीच ऑर्डर दोनदा तयार करू शकणाऱ्या API वर काम केले.",
    },
    narrowed: { en: "Investigated a duplicate-order issue in an API.", mr: "API मधील दुहेरी ऑर्डरच्या समस्येचा तपास केला." },
    limit: "Does not prove behaviour under concurrent requests.",
  },
  webhook_timeout: {
    title: "API Debugging and Error Handling",
    skillSlugs: ["api-debugging", "error-handling"],
    claim: "Demonstrated the ability to debug a webhook timeout and handle the failure safely.",
    context: {
      en: "Worked on a webhook endpoint that timed out when a downstream service was slow.",
      mr: "जोडलेली सेवा संथ असताना टाइमआउट होणाऱ्या वेबहुक एंडपॉइंटवर काम केले.",
    },
    narrowed: { en: "Investigated a webhook timeout.", mr: "वेबहुक टाइमआउटच्या समस्येचा तपास केला." },
    limit: "Does not show how the endpoint behaves under sustained load.",
  },
  import_rounding: {
    title: "Data Debugging",
    skillSlugs: ["data-debugging"],
    claim: "Demonstrated the ability to debug a rounding error in a data import.",
    context: {
      en: "Worked on a data import that rounded currency amounts incorrectly.",
      mr: "रकमांचे चुकीचे राउंडिंग करणाऱ्या डेटा इम्पोर्टवर काम केले.",
    },
    narrowed: { en: "Worked on a rounding error in a data import.", mr: "डेटा इम्पोर्टमधील राउंडिंगच्या त्रुटीवर काम केले." },
    limit: "Does not cover currencies or formats outside the tested case.",
  },
  failing_check: {
    title: "Resolving a Failing Check",
    wholeCheck: true,
    skillSlugs: ["problem-solving"],
    claim: "Changed the code after an automated check failed, and the same check then passed.",
    context: {
      en: "Worked on a project whose automated check was failing.",
      mr: "ज्या प्रकल्पाची स्वयंचलित तपासणी अयशस्वी होत होती त्यावर काम केले.",
    },
    narrowed: { en: "Worked on a project whose automated check failed.", mr: "ज्या प्रकल्पाची स्वयंचलित तपासणी अयशस्वी झाली त्यावर काम केले." },
    limit: "Does not show what the automated check covers. Commit times come from the author's computer.",
  },
};

const BASE_LIMITS = [
  "Does not independently establish who authored every code change.",
  "The content of the edits was not collected or assessed.",
];

/** Deterministic wording. Used as-is without an AI provider, and as the fallback when AI output is refused. */
export function templateFor(task: SessionTask, candidate: ClaimCandidate): ClaimText {
  const issue = ISSUES[task.issueCode];
  if (!issue) throw new Error(`Unknown issue code: ${task.issueCode}`);
  const id = candidate.targetTestId ?? "";
  const [noun, nounMr] = issue.wholeCheck ? ["check", "तपासणी"] : ["test", "चाचणी"];
  const resultEn = `${issue.wholeCheck ? "Check" : "Test"} ${id} failed before the edit and passed on the subsequent run.`;
  const resultMr = `बदल करण्यापूर्वी ${id} ही ${nounMr} अयशस्वी झाली आणि त्यानंतरच्या रनमध्ये यशस्वी झाली.`;
  const has = (role: string) => candidate.evidence.some((e) => e.role === role);
  const narrowedClaim = {
    en: [
      issue.narrowed.en,
      has("failing_test") ? `${issue.wholeCheck ? "The record shows" : "Reproduced it with"} failing ${noun} ${id}${has("edit") ? " and edited the source" : ""}.` : "",
      "The session does not show whether the issue was resolved.",
    ].filter(Boolean).join(" "),
    mr: [
      issue.narrowed.mr,
      has("failing_test") ? `अयशस्वी ${nounMr} ${id} द्वारे ती समस्या दाखवली${has("edit") ? " आणि सोर्समध्ये बदल केला" : ""}.` : "",
      "समस्या सुटली का, हे या सत्रातून दिसत नाही.",
    ].filter(Boolean).join(" "),
  };
  const limitations = [...BASE_LIMITS, issue.limit];

  switch (candidate.key) {
    case "primary":
      return {
        title: issue.title, skillSlugs: issue.skillSlugs, claim: issue.claim, narrowedClaim, limitations,
        summaryEn: `${issue.context.en} ${resultEn}`,
        summaryMr: `${issue.context.mr} ${resultMr}`,
      };
    case "testing":
      return {
        title: "Regression Testing", skillSlugs: ["testing"], narrowedClaim, limitations,
        claim: `Changed a test before fixing the code, and used test ${id} to confirm the result.`,
        summaryEn: `Edited the test first, saw test ${id} fail, then changed the source until it passed.`,
        summaryMr: `आधी चाचणीत बदल केला, ${id} ही चाचणी अयशस्वी होताना पाहिली आणि ती यशस्वी होईपर्यंत सोर्समध्ये बदल केला.`,
      };
    case "investigation":
      return {
        title: "Problem Solving", skillSlugs: ["problem-solving", "logical-reasoning"], narrowedClaim, limitations,
        claim: `Inspected the running system before changing code, then resolved the issue covered by test ${id}.`,
        summaryEn: `Looked at runtime state several times before the first edit. ${resultEn}`,
        summaryMr: `पहिला बदल करण्यापूर्वी रनटाइम स्थिती अनेकदा तपासली. ${resultMr}`,
      };
  }
}
