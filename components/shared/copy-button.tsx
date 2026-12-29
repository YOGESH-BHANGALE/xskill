"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function CopyButton({ value, label = "Copy", iconOnly = false }: { value: string; label?: string; iconOnly?: boolean }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch {
      toast.error("Could not copy. Select the text and copy it by hand.");
    }
  };
  const Icon = done ? Check : Copy;
  return (
    <Button type="button" variant="outline" size={iconOnly ? "icon-sm" : "sm"} onClick={copy} aria-label={iconOnly ? label : undefined}>
      <Icon aria-hidden />
      {!iconOnly && (done ? "Copied" : label)}
    </Button>
  );
}
