import { Loading, VerificationSkeleton } from "@/components/shared/skeletons";

export default function VerifyLoading() {
  return <Loading><p className="mb-6 text-muted-foreground">Checking the signature</p><VerificationSkeleton /></Loading>;
}
