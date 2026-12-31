import { Loading, PageHeaderSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function EmployerLoading() {
  return <Loading><PageHeaderSkeleton /><div className="space-y-6"><Skeleton className="h-56 w-full" /><div className="grid gap-6 lg:grid-cols-2"><Skeleton className="h-56" /><div className="grid gap-4"><Skeleton className="h-24" /><Skeleton className="h-24" /></div></div><Skeleton className="h-18 w-full" /></div></Loading>;
}
