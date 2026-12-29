"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const EVERY_MS = 15_000;

/** Refreshes the page data when something new arrives. What a person is typing is kept. */
export function LiveRefresh() {
  const router = useRouter();
  const last = useRef<string>(undefined);
  useEffect(() => {
    const leaving = new AbortController();
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/updates", { cache: "no-store", signal: leaving.signal });
        if (!res.ok) return;
        const { stamp } = ((await res.json()) as { data: { stamp: string } }).data;
        if (leaving.signal.aborted) return;
        if (last.current !== undefined && last.current !== stamp) router.refresh();
        last.current = stamp;
      } catch {
        // Offline, restarting or leaving the page. The next check, if any, tries again.
      }
    };
    void check();
    const timer = setInterval(check, EVERY_MS);
    document.addEventListener("visibilitychange", check);
    return () => { leaving.abort(); clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, [router]);
  return null;
}
