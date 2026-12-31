import { ClipboardCheck, FileSignature, FolderOpen, ListChecks, ScanLine, ShieldCheck, SlidersHorizontal, Sparkles, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { T } from "@/lib/i18n/text";

export const STEPS: { icon: LucideIcon; who: "Candidate" | "Xskill" | "Recruiter"; title: string; body: string }[] = [
  { icon: FolderOpen, who: "Candidate", title: "Selects a work session", body: "Only titles and times are listed at this point. No events have been read." },
  { icon: SlidersHorizontal, who: "Candidate", title: "Gives consent and picks a purpose", body: "The candidate chooses which event types may be read. Declining means nothing is collected." },
  { icon: ScanLine, who: "Xskill", title: "Reads the agreed events", body: "Names, file paths, messages and code are dropped. Repeated events are removed. IDs and order are kept." },
  { icon: Sparkles, who: "Xskill", title: "Drafts skill claims", body: "Each claim points to event IDs. AI may ask one question and help with the wording, in English and Marathi. It cannot add evidence." },
  { icon: ListChecks, who: "Xskill", title: "Checks every claim", body: "Fixed rules decide: supported, needs context, or flagged for a person to review." },
  { icon: ClipboardCheck, who: "Candidate", title: "Reviews and approves", body: "The candidate sees the wording, evidence and limitations, and can reject the draft or ask for a correction." },
  { icon: FileSignature, who: "Xskill", title: "Signs the card", body: "The approved record is canonicalised, hashed with SHA-256 and signed with Ed25519. That version can never be edited." },
  { icon: ShieldCheck, who: "Recruiter", title: "Verifies it", body: "Opening the link or QR code repeats the signature check and shows the evidence and the limits." },
];
const WHO = { Candidate: "bg-cyan-soft text-cyan", Xskill: "bg-surface text-ink", Recruiter: "bg-gold-soft text-gold" };

export function ProcessDiagram() {
  return (
    <ol className="grid gap-x-10 md:grid-cols-2">
      {STEPS.map((s, i) => (
        <li key={s.title} className={cn("relative flex gap-5 pb-9", i % 2 === 1 && "md:mt-16 md:-mb-16")}>
          {i < STEPS.length - 1 && <span aria-hidden className={cn("absolute top-11 left-[21px] h-[calc(100%-2.75rem)] w-px bg-input", i === STEPS.length - 2 && "md:hidden")} />}
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-input bg-background text-ink"><s.icon className="size-5" aria-hidden /></span>
          <div className="pt-0.5">
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><span className="font-mono">{i + 1}</span><span className={cn("rounded-sm px-1.5 py-0.5 text-xs font-medium", WHO[s.who])}><T>{s.who}</T></span></p>
            <h3 className="mt-1 text-lg font-semibold"><T>{s.title}</T></h3>
            <p className="mt-1 text-muted-foreground"><T>{s.body}</T></p>
          </div>
        </li>
      ))}
    </ol>
  );
}
