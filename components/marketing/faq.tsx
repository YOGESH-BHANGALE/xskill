import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { T } from "@/lib/i18n/text";

export function Faq({ items }: { items: readonly (readonly [question: string, answer: string])[] }) {
  return (
    <Accordion type="single" collapsible className="max-w-3xl rounded-xl border bg-card px-5 shadow-soft sm:px-7">
      {items.map(([q, a]) => (
        <AccordionItem key={q} value={q}>
          <AccordionTrigger className="py-5 text-base"><T>{q}</T></AccordionTrigger>
          <AccordionContent className="max-w-prose pb-5 text-base text-muted-foreground"><T>{a}</T></AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
