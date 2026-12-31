-- Keeps human decisions from being undone by a new run, frees cases of people who
-- stop reviewing, and keeps the record of who opened an identity.

-- ================================================================ rejected work
-- Outlives the session, so that deleting and adding the same work again does not
-- wipe a reviewer's rejection. It holds a coded reference, not a title or an address.
create table public.rejected_work (
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  work_hash text not null,
  created_at timestamptz not null default now(),
  primary key (candidate_id, work_hash)
);
alter table public.rejected_work enable row level security;
revoke all on public.rejected_work from public, anon, authenticated;
grant select, insert, delete on public.rejected_work to service_role;

create function public.work_hash(s public.candidate_sessions) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(s.candidate_id::text || ':' || s.source_id || ':' || s.external_ref, 'UTF8')), 'hex');
$$;

create function public.note_rejection() returns trigger language plpgsql set search_path = '' as $$
declare s public.candidate_sessions;
begin
  select * into s from public.candidate_sessions where id = new.session_id;
  if s.id is null then return null; end if;
  if new.outcome = 'rejected' then
    insert into public.rejected_work (candidate_id, work_hash) values (s.candidate_id, public.work_hash(s)) on conflict do nothing;
  elsif not exists (select 1 from public.skill_claims where session_id = s.id and outcome = 'rejected') then
    delete from public.rejected_work where candidate_id = s.candidate_id and work_hash = public.work_hash(s); -- overturned on appeal
  end if;
  return null;
end $$;
create trigger note_rejection after update of outcome on public.skill_claims
  for each row when (old.outcome is distinct from new.outcome and 'rejected' in (old.outcome, new.outcome)) execute function public.note_rejection();

insert into public.rejected_work (candidate_id, work_hash)
  select distinct s.candidate_id, public.work_hash(s) from public.candidate_sessions s
  join public.skill_claims c on c.session_id = s.id and c.outcome = 'rejected' on conflict do nothing;

create or replace function public.record_consent(p_actor uuid, p_session uuid, p_granted boolean, p_purpose text,
  p_types public.event_type[], p_notice text) returns void language plpgsql set search_path = '' as $$
declare s public.candidate_sessions;
begin
  perform public.require_role(p_actor, 'candidate');
  select * into s from public.candidate_sessions where id = p_session and candidate_id = p_actor for update;
  if s.id is null then perform public.fail('XS404', 'Session not found.'); end if;
  -- A run lasts a minute at most. After that it was cut off, and the candidate may start again.
  if s.status = 'processing' and s.updated_at > now() - interval '90 seconds' then
    perform public.fail('XS409', 'This session is already being processed.');
  end if;
  if p_granted and cardinality(p_types) = 0 then perform public.fail('XS422', 'Choose at least one event type.'); end if;
  if p_granted and exists (select 1 from public.rejected_work where candidate_id = p_actor and work_hash = public.work_hash(s)) then
    perform public.fail('XS409', 'A reviewer did not support a claim from this work, so it cannot be checked again. You can appeal that decision under Reviews and appeals.');
  end if;
  if p_granted and exists (select 1 from public.review_cases rc join public.skill_claims c on c.id = rc.claim_id
      where c.session_id = p_session and c.superseded_at is null
        and (rc.status = 'appealed' or (rc.status in ('open', 'awaiting_context') and rc.assigned_to is not null))) then
    perform public.fail('XS409', 'A reviewer is looking at this work. Wait for the decision before you check it again.');
  end if;

  insert into public.session_consents (session_id, candidate_id, granted, purpose, event_types, notice_version)
  values (p_session, p_actor, p_granted, p_purpose, case when p_granted then p_types else '{}' end, p_notice);

  if p_granted then
    update public.candidate_sessions set status = 'processing', purpose = p_purpose,
      consented_event_types = p_types, consent_at = now() where id = p_session;
  elsif s.status = 'processing' and s.processed_at is not null then
    update public.candidate_sessions set status = 'processed' where id = p_session; -- the earlier result still stands
  elsif s.status in ('available', 'declined', 'failed', 'processing') then
    -- Declining stores the answer and nothing else. No events are fetched.
    update public.candidate_sessions set status = 'declined', purpose = null,
      consented_event_types = '{}', consent_at = null where id = p_session;
  end if;
  perform public.audit(p_actor, case when p_granted then 'consent.granted' else 'consent.declined' end, 'session', p_session::text,
    jsonb_build_object('purpose', p_purpose, 'event_types', case when p_granted then to_jsonb(p_types) else '[]'::jsonb end));
end $$;

-- ================================================================ cases of people who stop reviewing
create function public.release_cases() returns trigger language plpgsql set search_path = '' as $$
declare v_user uuid;
begin
  if tg_table_name = 'user_roles' then v_user := old.user_id; else v_user := new.id; end if;
  update public.review_cases set assigned_to = null where assigned_to = v_user and status in ('open', 'awaiting_context', 'appealed');
  return null;
end $$;
create trigger release_cases after delete on public.user_roles
  for each row when (old.role = 'reviewer') execute function public.release_cases();
create trigger release_cases after update of status on public.profiles
  for each row when (old.status = 'active' and new.status <> 'active') execute function public.release_cases();

-- ================================================================ who opened an identity
-- The candidate keeps this record when the organisation closes its account.
alter table public.identity_access_events alter column org_id drop not null;
alter table public.identity_access_events drop constraint identity_access_events_org_id_fkey;
alter table public.identity_access_events add constraint identity_access_events_org_id_fkey
  foreign key (org_id) references public.employer_organisations (id) on delete set null;
alter table public.identity_access_events add column org_name text;
update public.identity_access_events e set org_name = o.name from public.employer_organisations o where o.id = e.org_id;
create function public.keep_org_name() returns trigger language plpgsql set search_path = '' as $$
begin
  select name into new.org_name from public.employer_organisations where id = new.org_id;
  return new;
end $$;
create trigger keep_org_name before insert on public.identity_access_events for each row execute function public.keep_org_name();

-- ================================================================ links and listing
-- Listing is for confirmed employers in search. It does not open the card to everyone who knows its address.
create or replace function public.get_card_for_verification(p_card uuid, p_token_hash text, p_viewer uuid) returns jsonb
language plpgsql stable set search_path = '' as $$
declare k public.skill_cards; v_org uuid; v_grant public.employer_access_grants; v_ok boolean; v_verified boolean := false; v public.skill_card_versions; v_outcome text; v_review boolean;
begin
  select * into k from public.skill_cards where id = p_card;
  if k.id is null then return null; end if;
  if p_viewer is not null then
    select m.org_id, o.status = 'verified' into v_org, v_verified from public.employer_members m join public.employer_organisations o on o.id = m.org_id
      where m.user_id = p_viewer and o.status <> 'suspended';
    select * into v_grant from public.employer_access_grants g where g.card_id = p_card and g.org_id = v_org and g.revoked_at is null
      and (g.expires_at is null or g.expires_at > now());
  end if;
  v_ok := (k.is_listed and coalesce(v_verified, false)) or v_grant.id is not null or (p_viewer is not null and k.candidate_id = p_viewer)
    or exists (select 1 from public.card_share_links l where l.card_id = p_card and l.token_hash = p_token_hash
               and l.revoked_at is null and (l.expires_at is null or l.expires_at > now()));
  if not v_ok then return null; end if;
  select * into v from public.skill_card_versions where card_id = p_card and version = k.current_version and status = 'signed';
  select outcome::text into v_outcome from public.skill_claims where id = k.claim_id;
  v_review := exists (select 1 from public.review_cases where claim_id = k.claim_id and status in ('open', 'awaiting_context', 'appealed'));
  return jsonb_build_object(
    'cardId', k.id, 'title', k.title, 'cardStatus', k.status, 'isDemo', k.is_demo, 'createdAt', k.created_at,
    'expiresAt', k.expires_at, 'revokedAt', k.revoked_at, 'claimOutcome', v_outcome, 'underReview', v_review,
    'viewerOrgId', v_org, 'viewerHasGrant', v_grant.id is not null,
    'sharedFields', coalesce(to_jsonb(v_grant.identity_fields), '[]'::jsonb),
    'signed', case when v.id is null then null else jsonb_build_object('version', v.version, 'payload', v.payload, 'payloadHash', v.payload_hash,
      'signature', v.signature, 'keyId', v.key_id, 'signedAt', v.signed_at) end,
    'history', coalesce((select jsonb_agg(jsonb_build_object('version', h.version, 'signedAt', h.signed_at) order by h.version desc)
      from public.skill_card_versions h where h.card_id = p_card and h.status = 'signed'), '[]'::jsonb));
end $$;

create or replace function public.create_share_link(p_actor uuid, p_card uuid, p_link uuid, p_hash text, p_label text, p_expires timestamptz) returns void
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.skill_cards where id = p_card and candidate_id = p_actor;
  if not found then perform public.fail('XS404', 'Card not found.'); end if;
  if exists (select 1 from public.skill_cards where id = p_card and status = 'revoked') then perform public.fail('XS409', 'This card is revoked.'); end if;
  if p_expires is not null and p_expires <= now() then perform public.fail('XS422', 'Expiry must be in the future.'); end if;
  insert into public.card_share_links (id, card_id, token_hash, label, expires_at) values (p_link, p_card, p_hash, trim(p_label), p_expires);
  perform public.audit(p_actor, 'share_link.created', 'card', p_card::text, jsonb_build_object('link_id', p_link, 'expires_at', p_expires));
end $$;

revoke all on function public.work_hash(public.candidate_sessions), public.note_rejection(), public.release_cases(), public.keep_org_name() from public, anon, authenticated;
grant execute on function public.work_hash(public.candidate_sessions), public.note_rejection(), public.release_cases(), public.keep_org_name() to service_role;

-- ================================================================ suspended organisations and openable cards
-- my_org() stays empty for a suspended organisation, because it guards card data.
-- Members may still read their own membership and organisation, so they can be told what happened.
create function public.my_membership() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.org_id from public.employer_members m join public.profiles p on p.id = m.user_id
  where m.user_id = auth.uid() and p.status = 'active';
$$;
alter policy read_orgs on public.employer_organisations using (
  status = 'verified' or id = public.my_membership() or public.my_role('admin')
  or exists (select 1 from public.access_requests r where r.org_id = employer_organisations.id and r.candidate_id = (select auth.uid()))
  or exists (select 1 from public.employer_access_grants g where g.org_id = employer_organisations.id and g.candidate_id = (select auth.uid())));
alter policy read_members on public.employer_members using (
  org_id = public.my_org() or user_id = (select auth.uid()) or public.my_role('admin'));

create or replace function public.save_organisation(p_actor uuid, p_name text, p_website text, p_industry text, p_description text) returns uuid
language plpgsql set search_path = '' as $$
declare v_org uuid; v_owner boolean; v_old text; v_status text;
begin
  perform public.require_role(p_actor, 'recruiter');
  select m.org_id, m.is_owner, o.name, o.status::text into v_org, v_owner, v_old, v_status from public.employer_members m
    join public.employer_organisations o on o.id = m.org_id where m.user_id = p_actor;
  if v_org is null then
    insert into public.employer_organisations (name, website, industry, description)
    values (trim(p_name), nullif(trim(p_website), ''), nullif(trim(p_industry), ''), nullif(trim(p_description), '')) returning id into v_org;
    insert into public.employer_members (org_id, user_id, is_owner) values (v_org, p_actor, true);
    perform public.audit(p_actor, 'organisation.created', 'organisation', v_org::text);
  else
    if v_status = 'suspended' then perform public.fail('XS403', 'This organisation is suspended.'); end if;
    if not v_owner then perform public.fail('XS403', 'Only the organisation owner can change these details.'); end if;
    -- Renaming a verified organisation would let it borrow another company's name, so it goes back to pending.
    update public.employer_organisations set name = trim(p_name), website = nullif(trim(p_website), ''),
      industry = nullif(trim(p_industry), ''), description = nullif(trim(p_description), ''),
      status = case when trim(p_name) <> v_old and status = 'verified' then 'pending' else status end
    where id = v_org;
    perform public.audit(p_actor, 'organisation.updated', 'organisation', v_org::text);
  end if;
  return v_org;
end $$;

-- Which of these cards the caller's organisation can open right now, without a share link.
create function public.openable_cards(p_actor uuid, p_cards uuid[]) returns table (id uuid, title text, is_demo boolean)
language sql stable set search_path = '' as $$
  select k.id, k.title, k.is_demo from public.skill_cards k
  join public.employer_members m on m.user_id = p_actor
  join public.employer_organisations o on o.id = m.org_id and o.status <> 'suspended'
  where k.id = any (p_cards) and ((k.is_listed and o.status = 'verified') or exists (
    select 1 from public.employer_access_grants g where g.card_id = k.id and g.org_id = o.id
      and g.revoked_at is null and (g.expires_at is null or g.expires_at > now())));
$$;
revoke all on function public.my_membership(), public.openable_cards(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.my_membership() to authenticated, service_role;
grant execute on function public.openable_cards(uuid, uuid[]) to service_role;
