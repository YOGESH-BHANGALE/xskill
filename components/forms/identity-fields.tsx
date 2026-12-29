"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { useTranslator } from "@/lib/i18n/client";
import { IDENTITY_FIELDS, type IdentityField } from "@/types/domain";
import { T } from "@/lib/i18n/text";

export function IdentityFieldPicker({ value, onChange, offer = IDENTITY_FIELDS, legend }: { value: IdentityField[]; onChange: (v: IdentityField[]) => void; offer?: readonly IdentityField[]; legend: string }) {
  const { t } = useTranslator();
  return (
    <fieldset>
      <legend className="text-sm font-medium"><T>{legend}</T></legend>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2.5">
        {offer.map((f) => (
          <label key={f} className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={value.includes(f)} onCheckedChange={(on) => onChange(on === true ? [...value, f] : value.filter((x) => x !== f))} aria-label={t(`identity.${f}`)} />{t(`identity.${f}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
