import { SessionListSkeleton, Loading, PageHeaderSkeleton } from "@/components/shared/skeletons";

export default function PageLoading() {
  return <Loading><PageHeaderSkeleton /><SessionListSkeleton /></Loading>;
}
