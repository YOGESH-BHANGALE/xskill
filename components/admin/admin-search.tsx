import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { T } from "@/lib/i18n/text";

/** A plain GET form: works without JavaScript and keeps the query in the URL. */
export function AdminSearch({ action, value, label }: { action: string; value: string; label: string }) {
  return <form action={action} role="search" className="mb-5 flex max-w-md gap-2"><Input type="search" name="q" defaultValue={value} aria-label={label} placeholder={label} maxLength={80} /><Button type="submit" variant="outline" className="h-10"><Search aria-hidden /><T>Search</T></Button></form>;
}
