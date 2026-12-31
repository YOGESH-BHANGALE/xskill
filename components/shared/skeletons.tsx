import { Skeleton } from "@/components/ui/skeleton";
import { T } from "@/lib/i18n/text";

/**
 * Loading placeholders. Each mirrors the size and grid of the content it stands
 * in for, so nothing jumps when data arrives.
 */
const S = Skeleton;
const times = (n: number) => Array.from({ length: n }, (_, i) => i);
export function Loading({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only"><T>Loading</T></span>
      <div aria-hidden>{children}</div>
    </div>
  );
}
export function PageHeaderSkeleton() {
  return <div className="mb-8 space-y-2.5"><S className="h-8 w-52" /><S className="h-5 w-full max-w-md" /></div>;
}
export function StatsCardSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3 xl:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
      {times(count).map((i) => <div key={i} className="space-y-2 bg-card px-5 py-4"><S className="h-4 w-20" /><S className="h-7 w-12" /></div>)}
    </div>
  );
}
export function ChartSkeleton() {
  return (
    <div className="rounded-lg border bg-card">
      <div className="border-b px-5 py-4"><S className="h-4 w-36" /></div>
      <div className="flex h-56 items-end gap-3 p-5">{[40, 65, 30, 80, 55, 70, 45, 90].map((h, i) => <S key={i} className="flex-1 rounded-b-none" style={{ height: `${h}%` }} />)}</div>
    </div>
  );
}
export function TableSkeleton({ rows = 6, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="flex gap-6 border-b px-4 py-3">{times(columns).map((i) => <S key={i} className="h-4 flex-1" />)}</div>
      {times(rows).map((r) => <div key={r} className="flex gap-6 border-b px-4 py-4 last:border-0">{times(columns).map((c) => <S key={c} className="h-5 flex-1" />)}</div>)}
    </div>
  );
}
export function SessionListSkeleton() {
  return (
    <div className="divide-y overflow-hidden rounded-lg border bg-card">
      {times(3).map((i) => (
        <div key={i} className="flex items-center justify-between gap-6 px-5 py-5">
          <div className="flex-1 space-y-2.5"><S className="h-5 w-56 max-w-full" /><S className="h-4 w-80 max-w-full" /></div>
          <S className="h-6 w-28" />
        </div>
      ))}
    </div>
  );
}
export function EvidenceTimelineSkeleton() {
  return (
    <div className="space-y-5 rounded-lg border p-5">
      {times(7).map((i) => <div key={i} className="flex gap-4"><S className="size-8 shrink-0 rounded-full" /><div className="flex-1 space-y-2"><S className="h-4 w-40" /><S className="h-4 w-full max-w-lg" /></div></div>)}
    </div>
  );
}
export function SkillCardSkeleton() {
  return (
    <div className="space-y-5 rounded-lg border p-6">
      <div className="flex justify-between"><S className="h-5 w-32" /><S className="h-6 w-24" /></div>
      <S className="h-7 w-3/4" /><S className="h-5 w-full" /><S className="h-16 w-full" />
      <div className="flex justify-between border-t pt-4"><S className="h-4 w-28" /><S className="h-4 w-24" /></div>
    </div>
  );
}
export const CardGridSkeleton = ({ count = 4 }: { count?: number }) => <div className="grid gap-5 lg:grid-cols-2">{times(count).map((i) => <SkillCardSkeleton key={i} />)}</div>;
export function ProfileSkeleton() {
  return (
    <div className="max-w-2xl space-y-6 rounded-lg border p-6">
      {times(5).map((i) => <div key={i} className="space-y-2"><S className="h-4 w-24" /><S className="h-10 w-full" /></div>)}<S className="h-9 w-24" />
    </div>
  );
}
export function CandidateDetailsSkeleton() {
  return <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"><SkillCardSkeleton /><div className="space-y-4 rounded-lg border p-5"><S className="h-5 w-32" /><S className="h-20 w-full" /><S className="h-9 w-full" /></div></div>;
}
export function VerificationSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex gap-4 rounded-lg border p-6"><S className="size-12 shrink-0" /><div className="flex-1 space-y-2.5"><S className="h-7 w-52" /><S className="h-5 w-full max-w-md" /></div></div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"><SkillCardSkeleton /><div className="space-y-3 rounded-lg border p-5">{times(6).map((i) => <S key={i} className="h-5 w-full" />)}</div></div>
    </div>
  );
}
export function DashboardSkeleton() {
  return <Loading><div className="space-y-6"><S className="h-96 w-full" /><div className="grid gap-4 sm:grid-cols-3">{times(3).map((i) => <S key={i} className="h-[4.5rem]" />)}</div><SessionListSkeleton /></div></Loading>;
}
