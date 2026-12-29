import { StatsCardSkeleton, TableSkeleton, Loading, PageHeaderSkeleton } from "@/components/shared/skeletons";

export default function PageLoading() {
  return <Loading><PageHeaderSkeleton /><div className="space-y-6"><StatsCardSkeleton count={3} /><TableSkeleton columns={3} /></div></Loading>;
}
