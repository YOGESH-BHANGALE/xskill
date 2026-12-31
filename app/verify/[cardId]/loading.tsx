import { Loading, SkillCardSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { T } from "@/lib/i18n/text";

export default function VerifyLoading() {
  return <Loading><div className="mx-auto max-w-3xl space-y-6"><p className="text-muted-foreground"><T>Checking the signature</T></p><Skeleton className="h-36 w-full" /><SkillCardSkeleton /></div></Loading>;
}
