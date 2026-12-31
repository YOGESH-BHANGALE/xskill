"use client";

import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { ActionButton } from "@/components/dashboard/action-button";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { CopyButton } from "@/components/shared/copy-button";
import { Panel } from "@/components/shared/page";
import { PendingButton } from "@/components/shared/pending-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/hooks/use-action";
import { T, useTr } from "@/lib/i18n/text";

const PATH = "/api/connections/github";
const EXPOSURE = "GitHub activity is public. Someone could compare the times on a signed card with your public activity and work out who you are.";

export function GitHubPanel({ login }: { login: string | null }) {
  const tr = useTr();
  const [name, setName] = useState("");
  const [proof, setProof] = useState<{ login: string; code: string }>();
  const { run, pending } = useAction<{ login: string; code: string }>();

  if (login) {
    return (
      <Panel title="GitHub" description="Connected">
        <p className="font-mono text-sm">{login}</p>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground"><T>{EXPOSURE}</T></p>
        <div className="mt-4 flex flex-wrap gap-2">
          <ActionButton path="/api/sessions" body={{ sourceId: "github" }} success="GitHub checked for sessions"><T>Find sessions</T></ActionButton>
          <ConfirmAction trigger={<Button variant="outline"><T>Disconnect</T></Button>} title="Disconnect GitHub?" description="Sessions you already added stay until you delete them. New ones cannot be read." confirm="Disconnect GitHub" path={PATH} method="DELETE" success="GitHub disconnected" />
        </div>
      </Panel>
    );
  }
  return (
    <Panel title="Use my GitHub" description="Real work from public repositories you own.">
      {!proof ? (
        <form className="flex max-w-md flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void run(PATH, { body: { login: name, step: "start" } }, { refresh: false, onSuccess: setProof }); }}>
          <div className="min-w-0 flex-1 basis-56 space-y-1.5"><Label htmlFor="github-login"><T>GitHub username</T></Label><Input id="github-login" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={39} required pattern="[A-Za-z0-9](-?[A-Za-z0-9])*" title={tr("Letters, numbers and single hyphens only.")} /></div>
          <PendingButton type="submit" pending={pending} disabled={!name.trim()}><T>Continue</T></PendingButton>
        </form>
      ) : (
        <div className="max-w-prose space-y-4">
          <p className="text-sm"><T>Prove the account is yours: create a public gist and paste this code as its description. The content can be anything.</T></p>
          <div className="flex items-center gap-2 rounded-md border bg-surface px-3 py-2"><code className="min-w-0 flex-1 font-mono text-sm break-all">{proof.code}</code><CopyButton value={proof.code} label="Copy code" /></div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><a href="https://gist.github.com/" target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden /><T>Open GitHub Gist</T></a></Button>
            <PendingButton pending={pending} onClick={() => run(PATH, { body: { login: proof.login, step: "verify" } }, { success: "GitHub connected" })}><T>I created it, check now</T></PendingButton>
            <Button variant="ghost" onClick={() => setProof(undefined)}><T>Use another username</T></Button>
          </div>
          <p className="text-sm text-muted-foreground"><T>You can delete the gist after connecting.</T></p>
        </div>
      )}
      <p className="mt-4 max-w-prose text-sm text-muted-foreground"><T>{EXPOSURE}</T></p>
    </Panel>
  );
}
