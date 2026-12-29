import { EvidenceTimelineSkeleton, Loading, PageHeaderSkeleton } from "@/components/shared/skeletons";

export default function PageLoading() {
  return <Loading><PageHeaderSkeleton /><EvidenceTimelineSkeleton /></Loading>;
}
