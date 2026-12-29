# Xskill

**Real Work. Verified Skills.**

## 1. Project overview

Xskill turns evidence from a work session into a signed skill card. A candidate chooses a session and gives consent. Four agents read only the permitted events, link each claim to event IDs, and check it with fixed rules. The candidate approves the wording, the server signs it, and anyone with the link can check the signature.

A valid signature shows that a record is unchanged since it was signed. It does not prove who did the work or that every event was honest. The product says so on each card.

| Area | Path | What it does |
|---|---|---|
| Public | `/`, `/demo`, `/verify` | Explains the product, runs the live demonstrations, checks cards |
| Candidate | `/dashboard` | Sessions, consent, evidence, claims, cards, sharing, reviews, privacy centre |
| Employer | `/employer` | Skill search, verification, comparison, access requests |
| Reviewer | `/reviewer` | Flagged claims, decisions, appeals |
| Administrator | `/admin` | Users, organisations, signing keys, AI provider, audit log |

The four agents are in `agents/`:

1. **Evidence**: removes duplicates, strips private values and puts events in order.
2. **Skill**: links events to possible skills and drafts wording.
3. **Authenticity**: reports unusual patterns with an innocent explanation. It never accuses anyone.
4. **Validation**: applies fixed rules. The outcome is supported, needs context, or flagged for a person.

AI may only word summaries. It cannot add evidence, choose an outcome or sign. If it fails or names an event or test that is not in the evidence, fixed wording is used.

### Limits to know about

- **Rings is not connected.** Its adapter is a defined interface that reports itself as unavailable. Sessions come from the synthetic demo source.
- **Marathi** covers candidate navigation, headings, statuses, consent and claim summaries. Longer explanations and the public, employer, reviewer and administrator pages are in English.
- **Pages update on load**, not by push. Supabase Realtime is not used.
- The local authentication service is a small emulator for development. A deployment uses Supabase Auth.

## 2. Technology stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Lucide, React Hook Form, Zod, Recharts, Framer Motion. Supabase for PostgreSQL, Auth and row level security. Node.js `crypto` for SHA-256 and Ed25519, and `canonicalize` for RFC 8785. Vitest, Playwright and axe for tests.

## 3. Prerequisites

- Node.js 22 or newer, and npm
- For local development: nothing else. Docker is not needed.
- For a deployment: a Supabase project and a host for Next.js, such as Vercel

## 4. Installation

```bash
npm install
```

To run everything with demo data:

```bash
npm run db:local      # terminal 1, keep it open
npm run seed:demo     # terminal 2, once
npm run dev           # terminal 2, then open http://localhost:3000
```

## 5. Supabase configuration

**Local.** `npm run db:local` starts real PostgreSQL 17 and real PostgREST with a small authentication emulator. The first run downloads PostgREST. Data is kept in `.local/dev`.

**Hosted.**

1. Create a project and copy its URL, anon key and service role key.
2. Under Authentication, URL Configuration, set the site URL and add `https://your-domain.example/auth/callback` to the redirect URLs.
3. Under Authentication, set the minimum password length to 10 and keep email confirmation on.
4. Apply the migrations (section 7).

`supabase/config.toml` holds the matching settings for people who use the Supabase CLI with Docker.

## 6. Environment variables

`npm run db:local` writes `.env.local` with fresh random keys. For a deployment, start from `.env.example`.

| Variable | Needed | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Project address |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public key, limited by row level security |
| `NEXT_PUBLIC_SITE_URL` | Yes | Base of share links and redirects |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes, secret | Server writes |
| `SIGNING_PRIVATE_KEY` | Yes, secret | Signs cards. Create it with `npm run keys:generate` |
| `SHARE_LINK_SECRET` | Yes, secret | Derives share links. At least 32 characters |
| `ISSUER_NAME` | No | Issuer name on cards. Default: `Xskill` |
| `DEMO_MODE`, `DEMO_PASSWORD` | No | One-click synthetic accounts. Leave off in production |
| `OLLAMA_BASE_URL` | No | Ollama server |
| `OPENAI_COMPATIBLE_BASE_URL`, `OPENAI_COMPATIBLE_API_KEY` | No | Any service with that interface |
| `ANTHROPIC_API_KEY` | No | Anthropic |

## 7. Database setup

The migrations in `supabase/migrations` run in order:

1. Tables, types and indexes
2. Triggers, row level security and grants
3. Functions for every write
4. Skill categories, sources and default settings

`npm run db:local` applies them to an empty local database. After changing a migration, run `npm run db:local:reset`, which **erases local data**. For a hosted project:

```bash
npx supabase login
npx supabase link --project-ref your-project-ref
npx supabase db push
```

See [docs/DATABASE.md](docs/DATABASE.md) for the tables and access rules.

## 8. Seed instructions

```bash
npm run seed:demo
```

This creates synthetic people, sessions and cards through the application's own services, so the consents, checks and signatures are real. Every row is marked `is_demo`, signed records carry `"synthetic": true`, and the interface shows a "Synthetic demo" label. The command refuses to run unless `DEMO_MODE=true`. Do not run it, or `supabase/seed.sql`, against a production project.

## 9. Local development

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run typecheck` | Route types and TypeScript |
| `npm run lint` | ESLint |
| `npm run build` | Production build |
| `npm run make-admin -- person@example.com` | First administrator. Nobody can choose this role when registering |

Password reset emails are not sent locally. Read the link at `http://127.0.0.1:54321/auth/v1/inbox`.

```
app/         Pages and API routes
agents/      The evidence workflow, plain functions without I/O
services/    Business logic, called by pages and API routes
lib/         Authentication, cryptography, validation, translation
components/  Interface
supabase/    Migrations and seed
scripts/     Local stack, seeding, keys
tests/       Unit, integration and browser tests
```

## 10. Testing

```bash
npm test                   # agents, cryptography, rules
npm run test:integration   # services and row level security on a real database
npx playwright install chromium   # once
npm run test:e2e           # five user journeys, access control, accessibility
```

Integration and browser tests start their own empty databases on separate ports, so they do not touch development data and can run at the same time. The browser tests make a production build first. `node scripts/crawl.mjs`, run while the browser test server is up (`node scripts/e2e-server.mjs`), opens every page in every role and reports errors and overflow.

## 11. Production deployment

1. Set up Supabase (section 5) and apply the migrations.
2. Run `npm run keys:generate`. Store the private key in the host's secret settings and keep a backup in a secret manager.
3. Import the repository in Vercel and add the variables from section 6. Leave `DEMO_MODE` as `false`.
4. Register the public half of the signing key. Put the production values in a private `.env.local`, run `npm run keys:register`, then remove the file.
5. Deploy, register your own account, and run `npm run make-admin -- you@example.com` with the same values.
6. Confirm employers under Admin, Organisations. They cannot search before that.

**Changing the signing key.** Generate and register the new key, deploy it, then retire the old one under Admin, Signing keys. Cards signed with a retired key stay valid. Cards signed with a revoked key do not.

**Rate limits** use the client address from `X-Forwarded-For`. Vercel sets this header itself. On another host, make sure the proxy replaces any value the visitor sends.

## 12. Demo credentials

There are no shared passwords in this repository. With `DEMO_MODE=true`, the sign-in page lists the synthetic accounts and signs you in with one click. To type a password instead, use `DEMO_PASSWORD` from your own `.env.local`.

| Account | Email | Shows |
|---|---|---|
| Candidate A | `asha.demo@xskill.example` | Complete evidence and a signed card |
| Candidate B | `ravi.demo@xskill.example` | A missing test result, so the claim needs context |
| Candidate C | `kiran.demo@xskill.example` | A repeated pattern, sent to a reviewer |
| Employer A | `employer.a@xskill.example` | May see Candidate A's name and email |
| Employer B | `employer.b@xskill.example` | Same card, no identity |
| Reviewer 1 and 2 | `reviewer.one@`, `reviewer.two@xskill.example` | Decision, then appeal to a different person |
| Administrator | `admin.demo@xskill.example` | Users, keys and audit log |

`/demo` has three demonstrations that need no account: change one field of a signed record and see the check fail, compare the three outcomes, and ask the server for one identity as two employers.
