"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api/client";
import { useTr } from "@/lib/i18n/text";

interface Options<T> {
  success?: string;
  /** Runs after success, before the page refreshes. */
  onSuccess?: (data: T) => void;
  onError?: (error: ApiError) => void;
  refresh?: boolean;
}

/** One pattern for every button that changes something: pending state, toast, refresh. */
export function useAction<T = unknown>() {
  const router = useRouter();
  const tr = useTr();
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const run = useCallback(
    async (path: string, init: Parameters<typeof api>[1], options: Options<T> = {}) => {
      setSending(true);
      try {
        const data = await api<T>(path, init);
        if (options.success) toast.success(tr(options.success));
        options.onSuccess?.(data);
        if (options.refresh !== false) startRefresh(() => router.refresh());
      } catch (e) {
        const error = e instanceof ApiError ? e : new ApiError("Something went wrong. Try again.", "unknown");
        toast.error(tr(error.message));
        options.onError?.(error);
      } finally {
        setSending(false);
      }
    },
    [router, tr],
  );
  return { run, pending: sending || refreshing };
}
