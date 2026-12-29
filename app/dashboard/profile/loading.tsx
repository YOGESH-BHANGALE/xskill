import { ProfileSkeleton, Loading, PageHeaderSkeleton } from "@/components/shared/skeletons";

export default function PageLoading() {
  return <Loading><PageHeaderSkeleton /><ProfileSkeleton /></Loading>;
}
