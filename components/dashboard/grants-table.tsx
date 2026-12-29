import { ConfirmAction } from "@/components/shared/confirm-action";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import type { Translate } from "@/lib/i18n/dictionaries";
import type { GrantRow } from "@/services/permissions/service";
import { isLive } from "@/services/permissions/service";
import type { Locale } from "@/types/domain";

export function GrantsTable({ grants, t, locale }: { grants: GrantRow[]; t: Translate; locale: Locale }) {
  return (
    <Table>
      <TableHeader><TableRow><TableHead>Employer</TableHead><TableHead>Card</TableHead><TableHead>Identity details</TableHead><TableHead>Access</TableHead><TableHead><span className="sr-only">Action</span></TableHead></TableRow></TableHeader>
      <TableBody>
        {grants.map((g) => {
          const live = isLive(g);
          const org = g.employer_organisations?.name ?? "Closed organisation";
          return (
            <TableRow key={g.id}>
              <TableCell className="font-medium text-ink">{org}</TableCell>
              <TableCell>{g.skill_cards?.title ?? "Deleted card"}</TableCell>
              <TableCell>{g.identity_fields.length ? g.identity_fields.map((f) => t(`identity.${f}`)).join(", ") : "None, card only"}</TableCell>
              <TableCell>{live ? (g.expires_at ? `Until ${formatDate(g.expires_at, locale)}` : "No end date") : g.revoked_at ? `Ended ${formatDate(g.revoked_at, locale)}` : `Expired ${formatDate(g.expires_at!, locale)}`}</TableCell>
              <TableCell className="text-right">{live && <ConfirmAction trigger={<Button size="sm" variant="destructive" aria-label={`End access for ${org}`}>End access</Button>} title={`End access for ${org}?`} description="They lose the card and any identity details at once. They may remember what they have already seen. Other employers are not affected." confirm="End access" path={`/api/access-grants/${g.id}`} method="DELETE" success="Access ended" />}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
