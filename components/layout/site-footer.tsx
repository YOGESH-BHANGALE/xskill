import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { T } from "@/lib/i18n/text";

const GROUPS = [
  { title: "Product", links: [["/how-it-works", "How it works"], ["/demo", "Live demo"], ["/verify", "Verify a card"]] },
  { title: "For you", links: [["/candidates", "Candidates"], ["/recruiters", "Recruiters"], ["/register", "Create an account"]] },
  { title: "Trust", links: [["/security", "Security and privacy"], ["/accuracy", "Accuracy test"], ["/about", "About Xskill"], ["/privacy", "Privacy policy"], ["/terms", "Terms of use"], ["/api/keys", "Public signing keys"]] },
] as const;

export function SiteFooter() {
  return (
    <footer className="no-print mt-auto bg-ink text-white/70">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo inverted />
          <p className="mt-3 max-w-xs text-sm"><T>Real work. Verified skills.</T></p>
        </div>
        {GROUPS.map((g) => (
          <nav key={g.title} aria-label={g.title}>
            <h2 className="text-sm font-semibold text-white"><T>{g.title}</T></h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              {g.links.map(([href, label]) => (
                <li key={href}>
                  {href.startsWith("/api") ? <a href={href} className="hover:text-white"><T>{label}</T></a> : <Link href={href} className="hover:text-white"><T>{label}</T></Link>}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-4 py-5 text-sm sm:px-6"><T>A valid signature shows that a record has not changed since it was signed. It does not prove who did the work.</T></p>
      </div>
    </footer>
  );
}
