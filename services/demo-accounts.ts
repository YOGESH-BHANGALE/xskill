import type { Role } from "@/types/domain";

export const DEMO_ORG_A = "0a000000-0000-4000-8000-00000000000a";
export const DEMO_ORG_B = "0b000000-0000-4000-8000-00000000000b";
export const DEMO_LINK_LABEL = "Demo link";

interface DemoAccount {
  email: string;
  /** Invented people. example addresses cannot receive mail. */
  name: string;
  role: Role;
  label: string;
  about: string;
  orgId?: string;
}

export const DEMO_ACCOUNTS = {
  genuine: { email: "asha.demo@xskill.example", name: "Asha Demo", role: "candidate", label: "Candidate A", about: "Complete evidence, signed card" },
  missing: { email: "ravi.demo@xskill.example", name: "Ravi Demo", role: "candidate", label: "Candidate B", about: "A test result is missing" },
  suspicious: { email: "kiran.demo@xskill.example", name: "Kiran Demo", role: "candidate", label: "Candidate C", about: "Repeated pattern, under review" },
  employerA: { email: "employer.a@xskill.example", name: "Employer A Demo", role: "recruiter", label: "Employer A", about: "May see Candidate A's name and email", orgId: DEMO_ORG_A },
  employerB: { email: "employer.b@xskill.example", name: "Employer B Demo", role: "recruiter", label: "Employer B", about: "Same card, no identity access", orgId: DEMO_ORG_B },
  reviewer: { email: "reviewer.one@xskill.example", name: "Reviewer One Demo", role: "reviewer", label: "Reviewer 1", about: "Decides flagged claims" },
  appeals: { email: "reviewer.two@xskill.example", name: "Reviewer Two Demo", role: "reviewer", label: "Reviewer 2", about: "Handles appeals" },
  admin: { email: "admin.demo@xskill.example", name: "Admin Demo", role: "admin", label: "Administrator", about: "Users, keys and audit log" },
} as const satisfies Record<string, DemoAccount>;
export type DemoKey = keyof typeof DEMO_ACCOUNTS;
