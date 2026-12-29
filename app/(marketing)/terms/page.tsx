import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal";

export const metadata: Metadata = { title: "Terms of use", description: "The rules for using Xskill, and what a signed card does and does not mean." };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" lead="The rules for using Xskill, and what a signed card does and does not mean." sections={[
      { title: "What a signed card means", body: <p>A valid signature shows that a record is unchanged since Xskill signed it. It does not prove who did the work, that every event was honest, or that someone will perform well in a job. The limits written on a card are part of the card.</p> },
      { title: "Your account", body: <p>Give accurate details, keep your password private, and use one account for yourself. You must be old enough to agree to these terms where you live.</p> },
      { title: "If you are a candidate", body: <ul><li>Bring only sessions that show your own work.</li><li>Connect only accounts that belong to you.</li><li>Check that you are allowed to use evidence from work you did for someone else.</li><li>You decide what is signed and shared. You can revoke a card at any time.</li></ul> },
      { title: "If you are an employer", body: <ul><li>Use identity details only for the purpose the candidate shared them for, and delete your copies when it ends.</li><li>Do not treat a missing card or a declined request as evidence against someone.</li><li>Do not make a decision from a card alone. Follow the employment and data protection laws that apply to you.</li></ul> },
      { title: "What is not allowed", body: <p>Inventing or altering evidence, trying to identify a candidate who has not shared their identity, collecting cards in bulk, getting around access controls, or disrupting the service.</p> },
      { title: "Reviews and appeals", body: <p>Unclear cases go to a person. You can appeal a decision, and a different reviewer handles the appeal.</p> },
      { title: "Suspension and closing", body: <p>An account that breaks these rules can be suspended. You can close your own account in Settings.</p> },
      { title: "Availability and responsibility", body: <p>The service is provided as it is, and may change or be interrupted. As far as the law allows, the operator is not responsible for decisions that others make from a card. Nothing here limits rights that the law gives you.</p> },
      { title: "Changes", body: <p>The date at the top changes when these terms do. Continuing to use Xskill after a change means that you accept it.</p> },
    ]} />
  );
}
