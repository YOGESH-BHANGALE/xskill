import { ConfirmAction } from "@/components/shared/confirm-action";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import type { Translate } from "@/lib/i18n/dictionaries";
import type { GrantRow } from "@/services/permissions/service";
import { isLive } from "@/services/permissions/service";
import type { Locale } from "@/types/domain";
import { T } from "@/lib/i18n/text";

export function GrantsTable({ grants, t, locale }: { grants: GrantRow[]; t: Translate; locale: Locale }) {
  return (
    <Table>
      <TableHeader><TableRow><TableHead><T>Employer</T></TableHead><TableHead><T>Card</T></TableHead><TableHead><T>Identity details</T></TableHead><TableHead><T>Access</T></TableHead><TableHead><span className="sr-only"><T>Action</T></span></TableHead></TableRow></TableHeader>
      <TableBody>
        {grants.map((g) => {
          const live = isLive(g);
          const org = g.employer_organisations?.name ?? "Closed organisation";
          return (
            <TableRow key={g.id}>
              <TableCell className="font-medium text-ink">{org}</TableCell>
              <TableCell><T>{g.skill_cards?.title ?? "Deleted card"}</T></TableCell>
              <TableCell><T>{g.identity_fields.length ? g.identity_fields.map((f) => t(`identity.${f}`)).join(", ") : "None, card only"}</T></TableCell>
              <TableCell><T>{live ? (g.expires_at ? `Until ${formatDate(g.expires_at, locale)}` : "No end date") : g.revoked_at ? `Ended ${formatDate(g.revoked_at, locale)}` : `Expired ${formatDate(g.expires_at!, locale)}`}</T></TableCell>
              <TableCell className="text-right">{live && <ConfirmAction trigger={<Button size="sm" variant="destructive" aria-label={`End access for ${org}`}><T>End access</T></Button>} title={`End access for ${org}?`} description="They lose the card and any identity details at once. They may remember what they have already seen. Other employers are not affected." confirm="End access" path={`/api/access-grants/${g.id}`} method="DELETE" success="Access ended" />}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
