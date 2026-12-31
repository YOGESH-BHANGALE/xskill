"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { PendingButton } from "@/components/shared/pending-button";
import type { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";

/** A button that sends one request and refreshes the page. */
export function ActionButton({ path, method = "POST", body, success, onConflict, children, ...props }: { path: string; method?: "POST" | "DELETE"; body?: unknown; success: string; /** Where to go when somebody else was faster. */ onConflict?: string; children: ReactNode } & Omit<React.ComponentProps<typeof Button>, "onClick" | "children" | "asChild">) {
  const router = useRouter();
  const { run, pending } = useAction();
  return <PendingButton {...props} pending={pending} onClick={() => run(path, { method, body }, { success, onError: (e) => { if (onConflict && e.code === "conflict") { router.push(onConflict); router.refresh(); } } })}>{children}</PendingButton>;
}
