import type { Metadata } from "next";
import { CategoryDialog } from "@/components/admin/category-dialog";
import { PageHeader } from "@/components/shared/page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageActor } from "@/lib/auth/session";
import { listCategories } from "@/services/admin/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Skill categories" };

export default async function CategoriesPage() {
  const list = await listCategories(await requirePageActor("admin"));
  return (
    <>
      <PageHeader title="Skill categories" lead="Skills themselves are defined in code, because each one is tied to evidence rules." actions={<CategoryDialog />} />
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader><TableRow><TableHead><T>Name</T></TableHead><TableHead><T>Marathi</T></TableHead><TableHead><T>Skills</T></TableHead><TableHead><T>Status</T></TableHead><TableHead><span className="sr-only"><T>Action</T></span></TableHead></TableRow></TableHeader>
          <TableBody>{list.map((c) => <TableRow key={c.id}><TableCell><span className="block font-medium text-ink">{c.name}</span><span className="font-mono text-xs text-muted-foreground">{c.slug}</span></TableCell><TableCell lang="mr">{c.name_mr}</TableCell><TableCell className="min-w-56 whitespace-normal"><T>{c.skills.map((s) => s.name).join(", ") || "None"}</T></TableCell><TableCell><T>{c.is_active ? "Active" : "Hidden"}</T></TableCell><TableCell className="text-right"><CategoryDialog initial={{ id: c.id, slug: c.slug, name: c.name, nameMr: c.name_mr, description: c.description, active: c.is_active }} /></TableCell></TableRow>)}</TableBody>
        </Table>
      </div>
    </>
  );
}
