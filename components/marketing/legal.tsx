import type { ReactNode } from "react";
import { Container, PageHero } from "@/components/marketing/blocks";
import { operator } from "@/lib/legal";

export interface LegalSection { title: string; body: ReactNode }

/** Legal text is in English, which is the version that applies. */
export function LegalPage({ title, lead, sections }: { title: string; lead: string; sections: LegalSection[] }) {
  const who = operator();
  return (
    <>
      <PageHero title={title} lead={lead} />
      <Container className="py-14">
        <div className="max-w-prose space-y-10" lang="en">
          <p className="text-sm text-muted-foreground">Last updated 29 December 2026.</p>
          {sections.map((s, i) => <section key={s.title}><h2 className="text-xl font-semibold tracking-tight">{i + 1}. {s.title}</h2><div className="mt-3 space-y-3 text-muted-foreground [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">{s.body}</div></section>)}
          <section>
            <h2 className="text-xl font-semibold tracking-tight">{sections.length + 1}. Contact</h2>
            <p className="mt-3 text-muted-foreground">{who.name && who.contact ? <>This service is run by {who.name}. Write to {who.contact}.</> : "The operator of this installation has not published contact details yet. Do not enter personal data until they have."}</p>
          </section>
        </div>
      </Container>
    </>
  );
}
