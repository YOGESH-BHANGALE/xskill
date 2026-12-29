import { Loading, PageHeaderSkeleton, SessionListSkeleton } from "@/components/shared/skeletons";

export default function OnboardingLoading() {
  return <div className="mx-auto max-w-2xl px-4 py-24"><Loading><PageHeaderSkeleton /><SessionListSkeleton /></Loading></div>;
}
