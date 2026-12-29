import { notFound } from "@/lib/errors";
import { githubAdapter } from "./github";
import { ringsAdapter } from "./rings";
import { syntheticAdapter } from "./synthetic";
import type { SessionSourceAdapter } from "./types";

const ADAPTERS: Record<string, SessionSourceAdapter> = { synthetic: syntheticAdapter, github: githubAdapter, rings: ringsAdapter };

export function getAdapter(id: string): SessionSourceAdapter {
  const adapter = ADAPTERS[id];
  if (!adapter) throw notFound("Unknown session source.");
  return adapter;
}
