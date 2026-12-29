"use client";

import { useState, type ReactNode } from "react";
import { PendingButton } from "@/components/shared/pending-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-action";
import { T } from "@/lib/i18n/text";

/** Says what will happen, then does it. For anything hard to undo. */
export function ConfirmAction({ trigger, title, description, confirm, path, method = "POST", body, success, destructive = true, onDone, children }: {
  trigger: ReactNode; title: string; description: string; confirm: string; path: string; method?: "POST" | "DELETE"; body?: unknown; success: string;
  destructive?: boolean; onDone?: () => void; children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { run, pending } = useAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle><T>{title}</T></DialogTitle>
          <DialogDescription><T>{description}</T></DialogDescription>
        </DialogHeader>
        {children}
        <DialogFooter>
          <DialogClose asChild><Button variant="outline"><T>Cancel</T></Button></DialogClose>
          <PendingButton
            pending={pending}
            variant={destructive ? "destructive" : "default"}
            onClick={() => run(path, { method, body }, { success, refresh: !onDone, onSuccess: () => { setOpen(false); onDone?.(); } })}
          >
            <T>{confirm}</T>
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
