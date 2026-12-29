"use client";

import { useState, type ReactNode } from "react";
import { PendingButton } from "@/components/shared/pending-button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { T } from "@/lib/i18n/text";

/** One question, one text answer, one request. Used for corrections, revocations and appeals. */
export function NoteDialog({ trigger, title, description, label, field, path, extra, confirm, success, min = 0, max, destructive }: {
  trigger: ReactNode; title: string; description: string; label: string; field: string; path: string; extra?: Record<string, unknown>; confirm: string; success: string; min?: number; max: number; destructive?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const { run, pending } = useAction();
  const short = text.trim().length < min;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form method="post" className="space-y-5" onSubmit={(e) => { e.preventDefault(); void run(path, { body: { ...extra, [field]: text } }, { success, onSuccess: () => { setOpen(false); setText(""); } }); }}>
          <DialogHeader><DialogTitle><T>{title}</T></DialogTitle><DialogDescription><T>{description}</T></DialogDescription></DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={`note-${field}`}><T>{label}</T></Label>
            <Textarea id={`note-${field}`} value={text} maxLength={max} onChange={(e) => setText(e.target.value)} aria-describedby={min ? `note-${field}-hint` : undefined} />
            {min > 0 && <p id={`note-${field}-hint`} className="text-sm text-muted-foreground"><T>{`At least ${min} characters.`}</T></p>}
          </div>
          <DialogFooter><PendingButton type="submit" variant={destructive ? "destructive" : "default"} pending={pending} disabled={short}><T>{confirm}</T></PendingButton></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
