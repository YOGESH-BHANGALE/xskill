"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { T } from "@/lib/i18n/text";

export function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <div role="alert" className="mx-auto flex max-w-lg flex-col items-start gap-4 px-4 py-20">
      <TriangleAlert className="size-8 text-gold" aria-hidden />
      <h1 className="text-xl font-semibold"><T>This page could not be loaded</T></h1>
      <p className="text-muted-foreground"><T>Nothing you entered was changed. Try again, and if it keeps happening, quote the reference below.</T></p>
      {digest && <p className="font-mono text-sm text-muted-foreground">Reference {digest}</p>}
      <Button onClick={retry}><RotateCw aria-hidden /><T>Try again</T></Button>
    </div>
  );
}
