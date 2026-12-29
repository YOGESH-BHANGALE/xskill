import { SkillCardSkeleton, EvidenceTimelineSkeleton, Loading, PageHeaderSkeleton } from "@/components/shared/skeletons";

export default function PageLoading() {
  return <Loading><PageHeaderSkeleton /><div className="space-y-6"><SkillCardSkeleton /><EvidenceTimelineSkeleton /></div></Loading>;
}
