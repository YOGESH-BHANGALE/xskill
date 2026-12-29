import "server-only";
import type { UserClient } from "@/lib/supabase/server";
import { listSkillCatalogue } from "@/services/evidence/queries";

export const skillNames = async (db: UserClient) => new Map((await listSkillCatalogue(db)).map((s) => [s.slug, s.name]));
