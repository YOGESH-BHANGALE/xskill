"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { T, useTr } from "@/lib/i18n/text";

export function CopyButton({ value, label = "Copy", iconOnly = false }: { value: string; label?: string; iconOnly?: boolean }) {
  const [done, setDone] = useState(false);
  const tr = useTr();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch {
      toast.error(tr("Could not copy. Select the text and copy it by hand."));
    }
  };
  const Icon = done ? Check : Copy;
  return (
    <Button type="button" variant="outline" size={iconOnly ? "icon-sm" : "sm"} onClick={copy} aria-label={iconOnly ? label : undefined}>
      <Icon aria-hidden />
      {!iconOnly && <T>{done ? "Copied" : label}</T>}
    </Button>
  );
}
