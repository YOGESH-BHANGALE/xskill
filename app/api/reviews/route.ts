import { route } from "@/lib/api/handler";
import { listReviewerCases } from "@/services/reviews/service";

export const GET = route({ auth: "reviewer" }, ({ actor }) => listReviewerCases(actor));
