import { Loading } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function AuthLoading() {
  return <Loading><div className="space-y-5"><Skeleton className="h-8 w-56" />{[0, 1].map((i) => <div key={i} className="space-y-2"><Skeleton className="h-4 w-20" /><Skeleton className="h-10 w-full" /></div>)}<Skeleton className="h-11 w-full" /></div></Loading>;
}
