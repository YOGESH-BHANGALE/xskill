import { route } from "@/lib/api/handler";
import { listCandidateSkills } from "@/services/evidence/queries";

export const GET = route({ auth: "candidate" }, ({ actor }) => listCandidateSkills(actor));
