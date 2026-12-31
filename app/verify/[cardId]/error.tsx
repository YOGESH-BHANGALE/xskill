"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { T } from "@/lib/i18n/text";

/** The key or the card's status could not be read. That is never shown as a pass. */
export default function VerificationIncomplete({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="mx-auto flex max-w-lg flex-col items-start gap-4 px-4 py-20">
      <TriangleAlert className="size-8 text-gold" aria-hidden />
      <h1 className="text-xl font-semibold"><T>Check incomplete</T></h1>
      <p className="text-muted-foreground"><T>The signature or the status of this card could not be checked just now. Do not treat the card as valid until a check succeeds.</T></p>
      <Button onClick={retry}><RotateCw aria-hidden /><T>Check again</T></Button>
    </div>
  );
}
