-- Triggers, immutability guards, RLS policies and table privileges.
--
-- Model: `anon` and `authenticated` never receive INSERT/UPDATE/DELETE on any
-- table. They hold SELECT, filtered by RLS. Every write goes through a
-- service_role-only function in the next migration that re-checks the actor.
-- So someone calling the Supabase REST API directly with their own token can
-- read their own rows, and cannot, for example, mark a claim as supported.

create function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','candidate_identities','employer_organisations','skill_categories',
    'session_sources','candidate_sessions','skill_claims','skill_cards','review_cases','system_settings']
  loop
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- ------------------------------------------------ immutability
create function public.guard_card_version() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'signed' then
      raise exception using errcode = 'XS409', message = 'Signed card versions cannot be deleted.';
    end if;
    return old;
  end if;
  if old.status = 'signed' then
    raise exception using errcode = 'XS409', message = 'Signed card versions are immutable.';
  end if;
  if new.card_id <> old.card_id or new.version <> old.version then
    raise exception using errcode = 'XS409', message = 'A version cannot be moved or renumbered.';
  end if;
  if old.status = 'approved' and new.content is distinct from old.content then
    raise exception using errcode = 'XS409', message = 'Approved content cannot change. Create a new version.';
  end if;
  return new;
end $$;
create trigger guard_version before update or delete on public.skill_card_versions
  for each row execute function public.guard_card_version();

create function public.forbid_change() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'XS409', message = tg_table_name || ' is append-only.';
end $$;
create trigger append_only before update or delete on public.audit_logs
  for each row execute function public.forbid_change();
-- Decisions disappear only when their whole case does (account erasure cascades).
create trigger append_only before update on public.reviewer_decisions
  for each row when (old.reviewer_id is not distinct from new.reviewer_id)
  execute function public.forbid_change();

create function public.guard_public_key() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' or new.key_id <> old.key_id or new.public_key <> old.public_key then
    raise exception using errcode = 'XS409', message = 'Registered public keys cannot be altered or removed.';
  end if;
  return new;
end $$;
create trigger guard_key before update or delete on public.signing_public_keys
  for each row execute function public.guard_public_key();

-- ------------------------------------------------ new accounts
-- user_metadata is attacker-controlled, so the requested role is matched against
-- an allow-list. Reviewer and admin can only ever be granted by an administrator.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  requested text := new.raw_user_meta_data ->> 'requested_role';
  new_handle text;
begin
  loop
    new_handle := 'XS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.profiles where handle = new_handle);
  end loop;

  insert into public.profiles (id, handle, locale)
  values (new.id, new_handle,
          case when new.raw_user_meta_data ->> 'locale' = 'mr' then 'mr' else 'en' end);

  insert into public.candidate_identities (user_id, full_name, email)
  values (new.id, left(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 120), new.email);

  if requested in ('candidate', 'recruiter') then
    insert into public.user_roles (user_id, role) values (new.id, requested::public.app_role);
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------ helpers used by policies
-- SECURITY DEFINER so a policy can look at another table without recursing
-- into that table's own policies. Each answers only about the current caller.
create function public.my_role(r public.app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles ur join public.profiles p on p.id = ur.user_id
    where ur.user_id = auth.uid() and ur.role = r and p.status = 'active');
$$;

create function public.my_org() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.org_id from public.employer_members m
  join public.employer_organisations o on o.id = m.org_id
  join public.profiles p on p.id = m.user_id
  where m.user_id = auth.uid() and o.status <> 'suspended' and p.status = 'active';
$$;

create function public.my_org_can_see_card(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.employer_access_grants g
    where g.card_id = c and g.org_id = public.my_org()
      and g.revoked_at is null and (g.expires_at is null or g.expires_at > now()));
$$;

create function public.i_own_card(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.skill_cards where id = c and candidate_id = auth.uid());
$$;

create function public.i_can_see_claim(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.skill_claims where id = c and candidate_id = auth.uid())
      or (public.my_role('reviewer') and exists (
            select 1 from public.review_cases where claim_id = c and assigned_to = auth.uid()));
$$;

create function public.i_can_see_event(e uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.session_events ev join public.candidate_sessions s on s.id = ev.session_id
                 where ev.id = e and s.candidate_id = auth.uid())
      -- A reviewer sees an event only when it is linked to a claim in a case assigned to them.
      or (public.my_role('reviewer') and exists (
            select 1 from public.claim_evidence_links l join public.review_cases rc on rc.claim_id = l.claim_id
            where l.event_id = e and rc.assigned_to = auth.uid()));
$$;

create function public.i_can_see_case(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.review_cases rc where rc.id = c and (
    rc.candidate_id = auth.uid()
    or (public.my_role('reviewer') and rc.assigned_to = auth.uid())
    or public.my_role('admin')));
$$;

-- ------------------------------------------------ row level security
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    -- rate_limits is internal and has no client-facing policy at all.
    if t <> 'rate_limits' then
      execute format('grant select on public.%I to authenticated', t);
    end if;
  end loop;
end $$;
grant usage on schema public to anon, authenticated, service_role;
grant select on public.signing_public_keys, public.skill_categories, public.skills to anon;

create policy read_own on public.profiles for select to authenticated using (id = (select auth.uid()) or public.my_role('admin'));
-- No admin or employer policy here on purpose.
create policy read_own on public.candidate_identities for select to authenticated using (user_id = (select auth.uid()));
create policy read_own on public.user_roles for select to authenticated using (user_id = (select auth.uid()) or public.my_role('admin'));

create policy read_orgs on public.employer_organisations for select to authenticated using (
  status = 'verified' or id = public.my_org() or public.my_role('admin')
  or exists (select 1 from public.access_requests r where r.org_id = employer_organisations.id and r.candidate_id = (select auth.uid()))
  or exists (select 1 from public.employer_access_grants g where g.org_id = employer_organisations.id and g.candidate_id = (select auth.uid())));
create policy read_members on public.employer_members for select to authenticated using (org_id = public.my_org() or public.my_role('admin'));

create policy read_all on public.skill_categories for select to anon, authenticated using (true);
create policy read_all on public.skills for select to anon, authenticated using (true);
create policy read_all on public.signing_public_keys for select to anon, authenticated using (true);
create policy read_all on public.session_sources for select to authenticated using (true);

create policy read_own on public.candidate_sessions for select to authenticated using (candidate_id = (select auth.uid()));
create policy read_own on public.session_consents for select to authenticated using (candidate_id = (select auth.uid()));
create policy read_visible on public.session_events for select to authenticated using (public.i_can_see_event(id));
create policy read_own on public.workflow_runs for select to authenticated using (
  exists (select 1 from public.candidate_sessions s where s.id = session_id and s.candidate_id = (select auth.uid())));
create policy read_visible on public.skill_claims for select to authenticated using (public.i_can_see_claim(id));
create policy read_visible on public.claim_evidence_links for select to authenticated using (public.i_can_see_claim(claim_id));
create policy read_visible on public.authenticity_flags for select to authenticated using (public.i_can_see_claim(claim_id));
create policy read_visible on public.claim_contexts for select to authenticated using (public.i_can_see_claim(claim_id));

create policy read_visible on public.skill_cards for select to authenticated using (
  candidate_id = (select auth.uid()) or public.my_org_can_see_card(id));
create policy read_visible on public.skill_card_versions for select to authenticated using (
  public.i_own_card(card_id) or (status = 'signed' and public.my_org_can_see_card(card_id)));
create policy read_own on public.card_share_links for select to authenticated using (public.i_own_card(card_id));

create policy read_parties on public.access_requests for select to authenticated using (candidate_id = (select auth.uid()) or org_id = public.my_org());
create policy read_parties on public.employer_access_grants for select to authenticated using (candidate_id = (select auth.uid()) or org_id = public.my_org());
create policy read_own on public.identity_access_events for select to authenticated using (candidate_id = (select auth.uid()));

-- Reviewers also see unassigned cases (header only) so they can pick one up.
create policy read_cases on public.review_cases for select to authenticated using (
  candidate_id = (select auth.uid()) or public.my_role('admin')
  or (public.my_role('reviewer') and (assigned_to = (select auth.uid()) or (assigned_to is null and status in ('open', 'appealed')))));
create policy read_visible on public.reviewer_decisions for select to authenticated using (public.i_can_see_case(case_id));
-- A reviewer keeps sight of their own decisions, even after an appeal moves the case to someone else.
create policy read_own_decisions on public.reviewer_decisions for select to authenticated using (reviewer_id = (select auth.uid()));
create policy read_visible on public.appeals for select to authenticated using (public.i_can_see_case(case_id));

create policy read_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy read_admin on public.audit_logs for select to authenticated using (public.my_role('admin'));
create policy read_parties on public.verification_events for select to authenticated using (
  org_id = public.my_org() or public.i_own_card(card_id) or public.my_role('admin'));
create policy read_admin on public.system_settings for select to authenticated using (public.my_role('admin'));
