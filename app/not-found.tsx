import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { T } from "@/lib/i18n/text";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-start justify-center gap-5 px-4 py-20">
      <Logo />
      <h1 className="text-3xl font-semibold tracking-tight"><T>There is nothing at this address</T></h1>
      <p className="text-muted-foreground"><T>The page may have moved, or you may not have access to it.</T></p>
      <div className="flex gap-3"><Button asChild><a href="/home"><T>Go to my area</T></a></Button><Button asChild variant="outline"><Link href="/"><T>Home page</T></Link></Button></div>
    </main>
  );
}
