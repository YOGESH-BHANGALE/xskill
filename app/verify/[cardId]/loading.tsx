import { Loading, VerificationSkeleton } from "@/components/shared/skeletons";
import { T } from "@/lib/i18n/text";

export default function VerifyLoading() {
  return <Loading><p className="mb-6 text-muted-foreground"><T>Checking the signature</T></p><VerificationSkeleton /></Loading>;
}
