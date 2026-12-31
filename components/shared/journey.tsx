import { BadgeCheck, Check, FolderOpen, Send, type LucideIcon } from "lucide-react";
import { T } from "@/lib/i18n/text";
import { cn } from "@/lib/utils";

/** The whole product in three steps. Every candidate page shows the same ones. */
export const JOURNEY: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: FolderOpen, title: "Choose your work", body: "Connect GitHub, or try a ready-made demo. Nothing is read until you say yes." },
  { icon: BadgeCheck, title: "Check your card", body: "Xskill finds the skill in your work and makes a card. You read it and approve it." },
  { icon: Send, title: "Share it", body: "Send a link or a QR code. Anyone can check the card, without an account." },
];

/** Shows where the person is. `current` is 0, 1 or 2; 3 means everything is done. */
export function Journey({ current, className }: { current: number; className?: string }) {
  return (
    <ol aria-label="Your progress" className={cn("no-print flex items-start", className)}>
      {JOURNEY.map((s, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li key={s.title} aria-current={now ? "step" : undefined} className="relative flex flex-1 flex-col items-center gap-2 px-1 text-center">
            {i > 0 && <span aria-hidden className={cn("absolute top-[17px] right-[calc(50%+24px)] left-[calc(-50%+24px)] h-0.5 rounded-full", i <= current ? "bg-primary" : "bg-input")} />}
            <span className={cn("grid size-9 place-items-center rounded-full border-2 text-sm font-semibold", done ? "border-primary bg-primary text-white" : now ? "border-primary bg-background text-primary ring-4 ring-primary/15" : "border-input bg-background text-muted-foreground")}>
              {done ? <Check className="size-4" strokeWidth={3} aria-hidden /> : i + 1}
            </span>
            <span className={cn("text-sm leading-snug", now ? "font-semibold text-ink" : done ? "font-medium text-ink" : "text-muted-foreground")}><T>{s.title}</T>{done && <span className="sr-only"><T> (done)</T></span>}</span>
          </li>
        );
      })}
    </ol>
  );
}
