import { cn } from "@/lib/utils";

export function Logo({ inverted = false, className }: { inverted?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-lg font-semibold tracking-tight", inverted ? "text-white" : "text-ink", className)}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="6" className={inverted ? "fill-white/10" : "fill-ink"} />
        <path d="M8 8l6 8-6 8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="square" />
        <path d="M15 19l4 4 7-13" fill="none" stroke="#2fb984" strokeWidth="3" strokeLinecap="square" />
      </svg>
      Xskill
    </span>
  );
}
