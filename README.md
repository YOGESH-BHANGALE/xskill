# Xskill

**Real Work. Verified Skills.**

## 1. Project overview

Xskill turns evidence from a work session into a signed skill card. A candidate chooses a session and gives consent. Five agents read only the permitted events, link each claim to event IDs, and check it with fixed rules. The candidate approves the wording, the server signs it, and anyone with the link can check the signature.

A valid signature shows that a record is unchanged since it was signed. It does not prove who did the work or that every event was honest. The product says so on each card.

| Area | Path | What it does |
|---|---|---|
| Public | `/`, `/demo`, `/verify` | Explains the product, runs the live demonstrations, checks cards |
| Public | `/accuracy` | Runs the checks on 22 hand-made cases and shows what they get wrong |
| Candidate | `/dashboard` | Sessions, consent, evidence, claims, cards, sharing, reviews, privacy centre |
| Employer | `/employer` | Skill search, verification, comparison, access requests |
| Reviewer | `/reviewer` | Flagged claims, decisions, appeals |
| Administrator | `/admin` | Users, organisations, signing keys, AI provider, audit log |

The five agents are in `agents/`. They run in this order as one LangGraph workflow, on events that were already cleaned: duplicates and private values are removed first.

1. **Evidence**: links events to possible claims and names what is missing.
2. **Authenticity**: reports unusual patterns, including copied sessions, with an innocent explanation. It never accuses anyone.
3. **Investigator**: with an AI model on, chooses which views of the record to open, in at most three model calls. It writes a short finding and, if something is missing or unusual, one question in English and Marathi. Without a model, fixed text is used.
4. **Skill**: words the claims.
5. **Validation**: applies fixed rules. The outcome is supported, needs context, or flagged for a person.

The workflow then pauses until a person acts: the candidate about a missing item, a reviewer, or the candidate approving the card. One checkpoint per session is saved in the database, and the workflow resumes from it later.

If an item is missing, the candidate can let the agent ask the source for it (`POST /api/claims/[id]/follow-up`). The wider consent is stored first, anything else that arrives is dropped, and the checks run again. The candidate cannot type in a result.

AI may look through the cleaned record, ask that one question and word summaries. It cannot add evidence, change an outcome or sign. In a card it may only rearrange: any word that is neither neutral nor part of the fixed wording is refused, and Marathi always uses the fixed wording. If it fails, or names an event or test that is not in the evidence, fixed wording is used.

### Limits to know about

- **Rings is not connected.** Its adapter is a defined interface that reports itself as unavailable.
- **An invented log without any mistake in it is accepted.** On `/accuracy`, 11 of 12 and 8 of 10 cases are correct. No genuine work is flagged, but 3 of the 8 fakes are accepted. The cases were written by the people who wrote the rules, so this is a check of the logic, not real-world accuracy.
- **Copy detection compares measurements only:** test durations and edit sizes. It does not detect pasted code, because code is not collected.
- **Groq was tried by hand on the live site** with demo sessions on 31 December 2026. The automated tests use a local stand-in server.
- **GitHub sessions cover one kind of work:** an automated check that failed and later passed. See below.
- **The privacy policy and terms are drafts.** Someone qualified has to review them before the site opens to the public.
- The local authentication service is a small emulator for development. A deployment uses Supabase Auth.

### Where sessions come from

**Synthetic demo.** Four invented sessions, labelled as synthetic everywhere. They run through the same checks as real ones. The fourth, "Checkout order fix", is a copy of the first under new IDs and dates, and is flagged. Demo sessions are compared only with each other, never with real ones.

**GitHub.** Reads GitHub Actions runs in public, non-fork repositories that the candidate owns. It looks for a workflow that failed on a branch and passed on the same branch after new commits. The same commit passing on a second try does not count.

- **Proving ownership.** The candidate enters a username and gets a code. They publish it in a public gist, which only the account's owner can do. No GitHub password or access token is requested. One GitHub account can support one Xskill profile.
- **Before consent.** The session title (repository and workflow name), its times and a reference to the runs are stored. Only the candidate can read them.
- **After consent.** Only the agreed types are stored: check results and durations, lines added and removed by kind of file, number of files per commit, and times. Code, file names, commit messages, author names, commit hashes and run numbers are not. Event IDs are plain counters and the check is always called `CI1`.
- **What it can show.** One claim, "Resolving a Failing Check". A whole check passing does not show which test mattered, so no testing claim is made.
- **Privacy.** GitHub activity is public. Someone could match the times on a signed card with that activity and work out who the candidate is. The connection panel says so.
- **Request limit.** Without a token, GitHub allows 60 requests an hour for the whole server, and one session can use about 5 to 20. Set `GITHUB_TOKEN` on the server for real use. A token without any scopes is enough.

### Language

Every page is available in English and Marathi, except the privacy policy and terms, which are in English. The choice is kept in a cookie, and in the profile for people who are signed in. Text on a signed card may be shown in translation, but the signature always covers the original wording. IDs, hashes and test names are never translated.

### Live updates

Signed-in pages ask the server every 15 seconds whether something new concerns the person, and reload their data if so. Hidden tabs do not ask. Supabase Realtime is not used, because it needs the session in browser code and Xskill keeps it in an HttpOnly cookie.

### Browser protection

Every page gets a Content Security Policy with a fresh nonce, so only scripts sent with that response can run. Pages are therefore rendered per request.

## 2. Technology stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Lucide, React Hook Form, Zod, Recharts, Framer Motion. LangGraph (JavaScript, `@langchain/langgraph`) for the agent workflow. Supabase for PostgreSQL, Auth and row level security. Node.js `crypto` for SHA-256 and Ed25519, and `canonicalize` for RFC 8785. Vitest, Playwright and axe for tests.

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
4. Under Authentication, set up your own SMTP service. The built-in one delivers only to members of your Supabase organisation, so without your own service nobody else can confirm an email address or reset a password. Google sign-in works without it. Once a password reset email arrives, set `EMAIL_SIGNUP=true` and redeploy; until then the sign-up page offers Google only.
5. Apply the migrations (section 7).

`supabase/config.toml` holds the matching settings for people who use the Supabase CLI with Docker.

## 6. Environment variables

`npm run db:local` writes `.env.local` with fresh random keys. For a deployment, `npm run deploy:prepare` writes `.env.deploy` with new secrets (section 11). `.env.example` describes every variable.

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
| `OPERATOR_NAME`, `OPERATOR_CONTACT` | Before going public | Shown on the privacy policy and terms |
| `GITHUB_TOKEN` | Advised, secret | Raises GitHub's limit from 60 to 5,000 requests an hour. Reads public data only |
| `GITHUB_API_URL` | No | GitHub address. Changed only by the tests |
| `GROQ_API_KEY` | No, secret | Groq. With the default AI setting, adding this key turns AI on |
| `OLLAMA_BASE_URL` | No | Ollama server |
| `OPENAI_COMPATIBLE_BASE_URL`, `OPENAI_COMPATIBLE_API_KEY` | No | Any service with that interface |
| `ANTHROPIC_API_KEY` | No | Anthropic |

An administrator picks the AI provider under Admin, AI providers. The default is `auto`: it uses Groq when `GROQ_API_KEY` exists, with the model `openai/gpt-oss-120b`, and standard wording otherwise. When a provider is on, cleaned events from the session are sent to it.

## 7. Database setup

The migrations in `supabase/migrations` run in order:

1. Tables, types and indexes
2. Triggers, row level security and grants
3. Functions for every write
4. Skill categories, sources and default settings
5. Connected accounts and the GitHub source
6. Paused workflows, the search for copied sessions, and the `auto` AI setting. It changes the AI setting to `auto`, unless an administrator chose one
7. Protects reviewers' decisions from new runs, frees the cases of reviewers who leave, limits listed cards to confirmed employers, and tells a suspended organisation that it is suspended

`npm run db:local` applies the ones the local database does not have yet and keeps its data. After changing a migration that was already applied, run `npm run db:local:reset`, which **erases local data**. For a hosted project:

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
| `npm run make-admin -- person@example.com` | First administrator, using `.env.local`. Nobody can choose this role when registering |

Password reset emails are not sent locally. Read the link at `http://127.0.0.1:54321/auth/v1/inbox`.

```
app/         Pages and API routes
agents/      The five agents and their workflow. No database access
services/    Business logic, called by pages and API routes
lib/         Authentication, cryptography, validation, translation
components/  Interface
supabase/    Migrations and seed
scripts/     Local stack, seeding, keys
tests/       Unit, integration and browser tests
```

## 10. Testing

```bash
npm test                   # agents, workflow, accuracy cases, cryptography, rules
npm run test:integration   # services and row level security on a real database
npx playwright install chromium   # once
npm run test:e2e           # user journeys, access control, language, accessibility
```

Integration and browser tests start their own empty databases on separate ports, so they do not touch development data and can run at the same time. The browser tests make a production build first. GitHub is replaced by a local stand-in (`tests/helpers/fake-github.mjs`), and Groq by a small server inside its unit test, so no test contacts the real services.

The crawl opens every page in every role and reports errors, dead links and overflow:

```bash
node scripts/e2e-server.mjs                  # terminal 1, wait until it is ready
node scripts/crawl.mjs                       # terminal 2
CRAWL_LOCALE=mr node scripts/crawl.mjs       # in Marathi, also lists text left in English
```

In PowerShell, write the last one as `$env:CRAWL_LOCALE="mr"; node scripts/crawl.mjs`. It switches the demo accounts to Marathi, so run it last.

**On GitHub**, `.github/workflows/ci.yml` runs the type check, lint, unit, integration and browser tests on every push to `main` and on every pull request.

## 11. Production deployment

1. **Create the Supabase project** and choose its database password.
2. **Create the settings file:** `npm run deploy:prepare`. It writes `.env.deploy` with a new signing key and share-link secret, and never replaces an existing file. Git ignores it. Keep a copy in a password manager: a lost signing key cannot be recovered.
3. **Fill in the empty values** in `.env.deploy`. The Supabase address and keys are in the project's API settings. `NEXT_PUBLIC_SITE_URL` is the address the site will have, with `https://` and no slash at the end. `GITHUB_TOKEN` is optional: it raises GitHub's hourly request limit, and a token without any permissions is enough. `GROQ_API_KEY` is optional too and turns AI on.
4. **Apply the migrations** (section 7).
5. **Set up sign-in** in Supabase: addresses, password length, email confirmation and SMTP (section 5).
6. **Check and register the key:** `npm run deploy:check`. It checks the settings, the migrations and that private tables are closed to visitors, then registers the public half of the signing key. Fix anything marked `FAIL` and run it again.
7. **Import the repository in Vercel**, paste the contents of `.env.deploy` into Environment Variables, and deploy. If Vercel gives the site another address, correct `NEXT_PUBLIC_SITE_URL` in both places, update the addresses in Supabase, and deploy again.
8. **Become administrator.** Register on the live site, confirm your email, then run `npm run deploy:admin -- you@example.com`.
9. **Optional demo candidate.** `npm run deploy:demo` adds one invented candidate, marked as demo data, to the live database. It has no other role. Run it in a terminal and it asks you to choose a password. Without a terminal the account is created with no password, so nobody can sign in to it.
10. **Optional Google sign-in.** In Google Cloud create an OAuth client of type "Web application" with the redirect address `https://<project-ref>.supabase.co/auth/v1/callback`. In Supabase open Authentication, Sign In / Providers, Google, enter the client ID and secret, and switch it on. The button appears on the site within about a minute. New people choose candidate or recruiter after signing in; nobody becomes reviewer or administrator this way. Local development has no Google sign-in, and the browser tests use an invented Google account.
11. **Daily check.** `.github/workflows/site-check.yml` opens the live site once a day, and GitHub emails you if something fails. Reading the database daily also keeps a free Supabase project from being paused. In a fork, set the repository variable `SITE_URL` to your own address. GitHub stops scheduled workflows after 60 days without a commit; switch it back on under Actions.
12. **Confirm employers** under Admin, Organisations. They cannot search before that.
13. **Backups.** `npm run backup` reads the live project with the settings in `.env.deploy` and saves one encrypted file in the folder `Xskill-backups` in your home folder (change it with `BACKUP_DIR`). The first run adds a `BACKUP_KEY` to `.env.deploy`. Keep a copy of that file in a password manager and a copy of the backups on another device: without the key nobody can open them, and without `SIGNING_PRIVATE_KEY` and `SHARE_LINK_SECRET` you cannot sign as before or keep old share links working. Nothing runs by itself, so do this weekly and before each migration.

    To restore, create a new, empty Supabase project, apply the migrations, set `RESTORE_DATABASE_URL` (and `RESTORE_CA_FILE`, the database certificate) and run `npm run backup:restore -- <file>`. It refuses a project that has accounts, and either everything arrives or nothing does. Passwords are not in the backup, so people with a password reset it once, which needs your own mail service. A restore is tested automatically against the local database, not yet against a hosted Supabase project.
14. **Before opening to the public,** have the privacy policy and terms reviewed. Both pages say that contact details are missing until `OPERATOR_NAME` and `OPERATOR_CONTACT` are set.

**Changing the signing key.** Create one with `npm run keys:generate`, put it in `.env.deploy`, run `npm run deploy:check` to register it, change it in Vercel and deploy, then retire the old one under Admin, Signing keys. Cards signed with a retired key stay valid. Cards signed with a revoked key do not.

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

`/demo` has three demonstrations that need no account: change one field of a signed record and see the check fail, compare three outcomes across four sessions, and ask the server for one identity as two employers. [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md) is a five-minute script for presenting them.

## 13. Licence

MIT. See [LICENSE](LICENSE).
