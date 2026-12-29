-- Xskill schema. See docs/DATABASE.md for the reasoning behind each table.
-- Convention: identity data lives ONLY in candidate_identities. No other table
-- (and no signed payload) may contain a name, email, phone or college.


create type public.app_role as enum ('candidate', 'recruiter', 'reviewer', 'admin');
create type public.account_status as enum ('active', 'suspended');
create type public.org_status as enum ('pending', 'verified', 'suspended');
create type public.session_status as enum ('available', 'declined', 'processing', 'processed', 'failed');
create type public.event_type as enum (
  'session_marker', 'error_observed', 'debug_inspection', 'code_edit',
  'test_run', 'command_run', 'version_commit', 'idle'
);
create type public.claim_outcome as enum ('supported', 'needs_context', 'flagged', 'rejected');
create type public.evidence_role as enum ('failing_test', 'edit', 'passing_test', 'supporting', 'flagged');
create type public.card_status as enum ('draft', 'signed', 'revoked');
create type public.version_status as enum ('draft', 'approved', 'signed', 'rejected');
create type public.key_status as enum ('active', 'retired', 'revoked');
create type public.request_status as enum ('pending', 'approved', 'declined');
create type public.case_kind as enum ('authenticity', 'context', 'correction');
create type public.case_status as enum ('open', 'awaiting_context', 'decided', 'appealed', 'closed');
create type public.decision_type as enum ('support', 'correct', 'reject', 'request_context');
create type public.appeal_status as enum ('open', 'upheld', 'overturned');

-- ---------------------------------------------------------------- people
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique,
  headline text check (char_length(headline) <= 160),
  locale text not null default 'en' check (locale in ('en', 'mr')),
  status public.account_status not null default 'active',
  onboarded_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.candidate_identities (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 32),
  location text check (char_length(location) <= 120),
  college text check (char_length(college) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.candidate_identities is
  'RESTRICTED. Owner-only through RLS. Employers read it only through get_authorised_identity().';

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create table public.employer_organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  website text check (char_length(website) <= 200),
  industry text check (char_length(industry) <= 80),
  description text check (char_length(description) <= 600),
  status public.org_status not null default 'pending',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.employer_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.employer_organisations (id) on delete cascade,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  is_owner boolean not null default false,
  created_at timestamptz not null default now()
);
create index employer_members_org_idx on public.employer_members (org_id);

-- ------------------------------------------------------------ reference data
create table public.skill_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null,
  name_mr text not null,
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.skill_categories (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null,
  name_mr text not null,
  description text not null default '',
  created_at timestamptz not null default now()
);
create index skills_category_idx on public.skills (category_id);

create table public.session_sources (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name text not null,
  description text not null default '',
  is_enabled boolean not null default false,
  is_synthetic boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------ work evidence
create table public.candidate_sessions (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  source_id text not null references public.session_sources (id) on delete restrict,
  external_ref text not null,
  title text not null,
  task_summary text not null default '',
  started_at timestamptz not null,
  ended_at timestamptz not null,
  status public.session_status not null default 'available',
  purpose text check (purpose in ('job_application', 'internship', 'freelance_work', 'personal_record')),
  consented_event_types public.event_type[] not null default '{}',
  consent_at timestamptz,
  processed_at timestamptz,
  stats jsonb not null default '{}'::jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (candidate_id, source_id, external_ref),
  check (ended_at >= started_at)
);
create index candidate_sessions_candidate_idx on public.candidate_sessions (candidate_id, started_at desc);

-- Every consent answer is kept, including refusals.
create table public.session_consents (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.candidate_sessions (id) on delete cascade,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  granted boolean not null,
  purpose text,
  event_types public.event_type[] not null default '{}',
  notice_version text not null,
  created_at timestamptz not null default now()
);
create index session_consents_session_idx on public.session_consents (session_id, created_at desc);

create table public.session_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.candidate_sessions (id) on delete cascade,
  external_event_id text not null,
  seq integer not null check (seq >= 0),
  event_type public.event_type not null,
  occurred_at timestamptz not null,
  data jsonb not null default '{}'::jsonb,
  fingerprint text not null,
  processing_status text not null default 'processed' check (processing_status in ('processed', 'linked', 'flagged')),
  created_at timestamptz not null default now(),
  unique (session_id, external_event_id)
);
create index session_events_order_idx on public.session_events (session_id, seq);

create table public.workflow_runs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.candidate_sessions (id) on delete cascade,
  engine text not null,
  text_provider text not null,
  text_model text,
  steps jsonb not null default '[]'::jsonb,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index workflow_runs_session_idx on public.workflow_runs (session_id, created_at desc);

create table public.skill_claims (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.candidate_sessions (id) on delete cascade,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  run_id uuid references public.workflow_runs (id) on delete set null,
  title text not null,
  skill_slugs text[] not null check (cardinality(skill_slugs) > 0),
  drafted_text text not null,
  claim_text text not null,
  summary_en text not null,
  summary_mr text not null,
  outcome public.claim_outcome not null,
  checks jsonb not null default '[]'::jsonb,
  limitations jsonb not null default '[]'::jsonb,
  missing_item text,
  context_status text not null default 'none' check (context_status in ('none', 'requested', 'provided', 'declined')),
  human_reviewed boolean not null default false,
  superseded_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index skill_claims_candidate_idx on public.skill_claims (candidate_id, created_at desc);
create index skill_claims_session_idx on public.skill_claims (session_id);
create index skill_claims_skills_idx on public.skill_claims using gin (skill_slugs);

create table public.claim_evidence_links (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.skill_claims (id) on delete cascade,
  event_id uuid not null references public.session_events (id) on delete cascade,
  role public.evidence_role not null,
  validation_result text not null check (validation_result in ('accepted', 'questioned')),
  created_at timestamptz not null default now(),
  unique (claim_id, event_id, role)
);
create index claim_evidence_links_event_idx on public.claim_evidence_links (event_id);

create table public.authenticity_flags (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.skill_claims (id) on delete cascade,
  code text not null,
  reason text not null,
  event_refs text[] not null check (cardinality(event_refs) > 0),
  confidence text not null check (confidence in ('low', 'medium', 'high')),
  uncertainty text not null,
  innocent_explanation text not null,
  next_step text not null,
  created_at timestamptz not null default now()
);
create index authenticity_flags_claim_idx on public.authenticity_flags (claim_id);

create table public.claim_contexts (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.skill_claims (id) on delete cascade,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  declined boolean not null default false,
  body text check (char_length(body) <= 2000),
  created_at timestamptz not null default now(),
  check (declined or char_length(coalesce(body, '')) >= 10)
);
create index claim_contexts_claim_idx on public.claim_contexts (claim_id, created_at);

-- ------------------------------------------------------------ signed cards
create table public.signing_public_keys (
  id uuid primary key default gen_random_uuid(),
  key_id text not null unique,
  algorithm text not null default 'Ed25519' check (algorithm = 'Ed25519'),
  public_key text not null, -- base64 SPKI DER. The private key is never stored here.
  issuer_name text not null,
  status public.key_status not null default 'active',
  created_at timestamptz not null default now(),
  retired_at timestamptz
);

create table public.skill_cards (
  id uuid primary key default gen_random_uuid(),
  -- Kept (as null) if the account is erased, so a revoked record stays provable.
  candidate_id uuid references public.profiles (id) on delete set null,
  claim_id uuid references public.skill_claims (id) on delete set null,
  subject_ref text not null unique,
  title text not null,
  skill_slugs text[] not null,
  status public.card_status not null default 'draft',
  current_version integer,
  is_listed boolean not null default false,
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_reason text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'revoked') = (revoked_at is not null))
);
create unique index skill_cards_one_live_per_claim on public.skill_cards (claim_id) where status <> 'revoked';
create index skill_cards_candidate_idx on public.skill_cards (candidate_id, created_at desc);
create index skill_cards_listed_idx on public.skill_cards (updated_at desc) where is_listed;
create index skill_cards_skills_idx on public.skill_cards using gin (skill_slugs);

create table public.skill_card_versions (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.skill_cards (id) on delete restrict,
  version integer not null check (version > 0),
  status public.version_status not null default 'draft',
  change_note text,
  content jsonb not null,       -- the reviewable draft
  payload jsonb,                -- exactly what was signed
  payload_hash text check (payload_hash ~ '^[0-9a-f]{64}$'),
  signature text,
  key_id text references public.signing_public_keys (key_id) on delete restrict,
  approved_at timestamptz,
  signed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (card_id, version),
  check (status <> 'signed' or (payload is not null and payload_hash is not null
         and signature is not null and key_id is not null and signed_at is not null))
);

-- Only a hash of the share token is stored.
create table public.card_share_links (
  id uuid primary key,
  card_id uuid not null references public.skill_cards (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  label text not null check (char_length(label) between 1 and 80),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index card_share_links_card_idx on public.card_share_links (card_id);

-- ------------------------------------------------------------ employer access
create table public.access_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.employer_organisations (id) on delete cascade,
  requested_by uuid references public.profiles (id) on delete set null,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  card_id uuid not null references public.skill_cards (id) on delete cascade,
  fields text[] not null check (cardinality(fields) > 0 and fields <@ array['full_name','email','phone','location','college']),
  message text not null check (char_length(message) between 10 and 600),
  status public.request_status not null default 'pending',
  responded_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index access_requests_one_pending on public.access_requests (org_id, card_id) where status = 'pending';
create index access_requests_candidate_idx on public.access_requests (candidate_id, created_at desc);

-- A grant always covers one card for one employer. identity_fields may be empty:
-- that employer then sees the card and nothing about who holds it.
create table public.employer_access_grants (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  org_id uuid not null references public.employer_organisations (id) on delete cascade,
  card_id uuid not null references public.skill_cards (id) on delete cascade,
  identity_fields text[] not null default '{}' check (identity_fields <@ array['full_name','email','phone','location','college']),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at is null or expires_at > created_at)
);
create unique index employer_access_grants_one_live on public.employer_access_grants (org_id, card_id) where revoked_at is null;
create index employer_access_grants_candidate_idx on public.employer_access_grants (candidate_id, created_at desc);

create table public.identity_access_events (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  org_id uuid not null references public.employer_organisations (id) on delete cascade,
  viewed_by uuid references public.profiles (id) on delete set null,
  fields text[] not null,
  created_at timestamptz not null default now()
);
create index identity_access_events_candidate_idx on public.identity_access_events (candidate_id, created_at desc);

-- ------------------------------------------------------------ human review
create table public.review_cases (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.skill_claims (id) on delete cascade,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  kind public.case_kind not null,
  reason text not null,
  status public.case_status not null default 'open',
  assigned_to uuid references public.profiles (id) on delete set null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index review_cases_one_live on public.review_cases (claim_id)
  where status in ('open', 'awaiting_context', 'appealed');
create index review_cases_queue_idx on public.review_cases (status, created_at);
create index review_cases_assigned_idx on public.review_cases (assigned_to);
create index review_cases_candidate_idx on public.review_cases (candidate_id, created_at desc);

create table public.appeals (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.review_cases (id) on delete cascade,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 20 and 2000),
  status public.appeal_status not null default 'open',
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index appeals_one_open on public.appeals (case_id) where status = 'open';
create index appeals_candidate_idx on public.appeals (candidate_id, created_at desc);

create table public.reviewer_decisions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.review_cases (id) on delete cascade,
  appeal_id uuid references public.appeals (id) on delete cascade,
  reviewer_id uuid references public.profiles (id) on delete set null,
  decision public.decision_type not null,
  reason text not null check (char_length(reason) between 10 and 2000),
  corrected_text text check (char_length(corrected_text) <= 600),
  created_at timestamptz not null default now(),
  check (decision <> 'correct' or corrected_text is not null)
);
create index reviewer_decisions_case_idx on public.reviewer_decisions (case_id, created_at);

-- ------------------------------------------------------------ operations
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null default '',
  link text check (link is null or link like '/%'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,  -- deliberately not a foreign key: history outlives accounts
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_action_idx on public.audit_logs (action, created_at desc);

create table public.verification_events (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.skill_cards (id) on delete cascade,
  version integer,
  result text not null check (result in ('valid', 'invalid_signature', 'revoked', 'expired',
    'review_pending', 'evidence_incomplete', 'not_issued')),
  duration_ms integer not null check (duration_ms >= 0),
  org_id uuid references public.employer_organisations (id) on delete set null,
  verified_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index verification_events_card_idx on public.verification_events (card_id, created_at desc);
create index verification_events_org_idx on public.verification_events (org_id, created_at desc);
create index verification_events_created_idx on public.verification_events (created_at desc);

create table public.system_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (bucket, window_start)
);
