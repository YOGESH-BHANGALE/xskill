import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { T } from "@/lib/i18n/text";

export interface FieldProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }) => ReactNode;
}
/** Label, hint and error wired to the control for screen readers. */
export function Field({ id, label, hint, error, optional, children }: FieldProps) {
  const described = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}><T>{label}</T>{optional && <span className="font-normal text-muted-foreground"><T> (optional)</T></span>}</Label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": described })}
      {error ? <p id={`${id}-error`} role="alert" className="text-sm text-destructive"><T>{error}</T></p> : hint ? <p id={`${id}-hint`} className="text-sm text-muted-foreground"><T>{hint}</T></p> : null}
    </div>
  );
}
