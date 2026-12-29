import { Hourglass } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";

export function OrgNotice({ status }: { status: "pending" | "suspended" }) {
  const pending = status === "pending";
  return (
    <EmptyState icon={Hourglass} title={pending ? "Search opens after confirmation" : "Your organisation is suspended"} action={<Button asChild variant="outline"><Link href={pending ? "/verify" : "/employer/organisation"}>{pending ? "Verify a card by link" : "Organisation profile"}</Link></Button>}>
      {pending ? "An administrator confirms new organisations first, so candidates know who is looking. You can already open cards that were shared with you." : "An administrator has paused access for this organisation."}
    </EmptyState>
  );
}
