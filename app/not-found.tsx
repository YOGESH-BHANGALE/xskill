import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-start justify-center gap-5 px-4 py-20">
      <Logo />
      <h1 className="text-3xl font-semibold tracking-tight">There is nothing at this address</h1>
      <p className="text-muted-foreground">The page may have moved, or you may not have access to it.</p>
      <div className="flex gap-3"><Button asChild><a href="/home">Go to my area</a></Button><Button asChild variant="outline"><Link href="/">Home page</Link></Button></div>
    </main>
  );
}
