import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";

export const isUuid = (s: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
/** For pages: a missing or inaccessible record becomes the 404 page. */
export const orNotFound = <T,>(work: Promise<T>): Promise<T> =>
  work.catch((e: unknown) => (e instanceof AppError && e.status === 404 ? notFound() : Promise.reject(e)));
