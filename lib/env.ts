import "server-only";
import { z } from "zod";

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  NEXT_PUBLIC_SITE_URL: z.url(),
  SIGNING_PRIVATE_KEY: z.string().min(40),
  ISSUER_NAME: z.string().min(2).default("Xskill"),
  SHARE_LINK_SECRET: z.string().min(32),
  DEMO_MODE: z.enum(["true", "false"]).default("false"),
  DEMO_PASSWORD: z.string().optional(),
  EMAIL_SIGNUP: z.enum(["true", "false"]).default("false"),
  GROQ_API_KEY: z.string().trim().optional(),
  OLLAMA_BASE_URL: z.url().optional(),
  OPENAI_COMPATIBLE_BASE_URL: z.url().optional(),
  OPENAI_COMPATIBLE_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  GITHUB_API_URL: z.url().default("https://api.github.com"),
  GITHUB_TOKEN: z.string().optional(),
  OPERATOR_NAME: z.string().optional(),
  OPERATOR_CONTACT: z.string().optional(),
});

let cached: z.infer<typeof schema> | undefined;

/** Validated lazily so `next build` works without production secrets. */
export function env() {
  if (cached) return cached;
  const present = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
  const parsed = schema.safeParse(present);
  if (!parsed.success) {
    const names = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Missing or invalid environment variables: ${names}. See .env.example.`);
  }
  cached = parsed.data;
  return cached;
}

export const isDemoMode = () => env().DEMO_MODE === "true";
