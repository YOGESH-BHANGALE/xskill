import { Loading, PageHeaderSkeleton, SessionListSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function DiscoverLoading() {
  return <Loading><PageHeaderSkeleton /><Skeleton className="h-13 w-full" /><Skeleton className="mt-4 mb-8 h-14 w-full" /><SessionListSkeleton /></Loading>;
}
