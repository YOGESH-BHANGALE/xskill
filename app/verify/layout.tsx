import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { getActor } from "@/lib/auth/session";

export default async function VerifyLayout({ children }: { children: React.ReactNode }) {
  return <><SiteHeader signedIn={(await getActor()) !== null} /><main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14">{children}</main><SiteFooter /></>;
}
