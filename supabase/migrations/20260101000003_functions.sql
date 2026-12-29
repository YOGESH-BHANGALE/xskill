-- Transactional write functions. All take the acting user as p_actor and are
-- executable by service_role only, so p_actor always comes from a session the
-- Next.js server has validated. Each function still re-checks ownership, which
-- means a bug in a route handler cannot turn into cross-account access.
--
-- Error codes map 1:1 to HTTP in lib/errors.ts:
--   XS403 forbidden · XS404 not found · XS409 conflict · XS422 invalid

create function public.fail(code text, msg text) returns void language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = code, message = msg;
end $$;

create function public.actor_has_role(p_actor uuid, r public.app_role) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.user_roles ur join public.profiles p on p.id = ur.user_id
                 where ur.user_id = p_actor and ur.role = r and p.status = 'active');
$$;

create function public.require_role(p_actor uuid, r public.app_role) returns void language plpgsql set search_path = '' as $$
begin
  if not public.actor_has_role(p_actor, r) then
    perform public.fail('XS403', 'You do not have permission to do this.');
  end if;
end $$;

create function public.require_org(p_actor uuid, p_verified boolean default false) returns uuid language plpgsql set search_path = '' as $$
declare o record;
begin
  perform public.require_role(p_actor, 'recruiter');
  select org.id, org.status into o from public.employer_members m
    join public.employer_organisations org on org.id = m.org_id where m.user_id = p_actor;
  if o.id is null then perform public.fail('XS403', 'Set up your organisation first.'); end if;
  if o.status = 'suspended' then perform public.fail('XS403', 'This organisation is suspended.'); end if;
  if p_verified and o.status <> 'verified' then
    perform public.fail('XS403', 'Your organisation must be verified by an administrator first.');
  end if;
  return o.id;
end $$;

create function public.audit(p_actor uuid, p_action text, p_entity text, p_id text, p_meta jsonb default '{}') returns void
language sql set search_path = '' as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata) values (p_actor, p_action, p_entity, p_id, coalesce(p_meta, '{}'));
$$;

create function public.notify_user(p_user uuid, p_title text, p_body text, p_link text) returns void
language sql set search_path = '' as $$
  insert into public.notifications (user_id, title, body, link) select p_user, p_title, p_body, p_link where p_user is not null;
$$;

create function public.notify_org(p_org uuid, p_title text, p_body text, p_link text) returns void
language sql set search_path = '' as $$
  insert into public.notifications (user_id, title, body, link)
  select user_id, p_title, p_body, p_link from public.employer_members where org_id = p_org;
$$;

-- ================================================================ onboarding
create function public.choose_role(p_actor uuid, p_role public.app_role) returns void language plpgsql set search_path = '' as $$
begin
  if p_role not in ('candidate', 'recruiter') then perform public.fail('XS403', 'This role is assigned by an administrator.'); end if;
  perform 1 from public.profiles where id = p_actor for update;
  if exists (select 1 from public.user_roles where user_id = p_actor) then
    perform public.fail('XS409', 'Your account already has a role.');
  end if;
  insert into public.user_roles (user_id, role) values (p_actor, p_role);
  perform public.audit(p_actor, 'role.chosen', 'user', p_actor::text, jsonb_build_object('role', p_role));
end $$;

create function public.save_profile(p_actor uuid, p_headline text, p_locale text, p_identity jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  update public.profiles set headline = nullif(trim(p_headline), ''), locale = coalesce(p_locale, locale) where id = p_actor;
  if p_identity is not null then
    update public.candidate_identities set
      full_name = nullif(trim(p_identity ->> 'full_name'), ''),
      phone = nullif(trim(p_identity ->> 'phone'), ''),
      location = nullif(trim(p_identity ->> 'location'), ''),
      college = nullif(trim(p_identity ->> 'college'), '')
    where user_id = p_actor;
  end if;
  perform public.audit(p_actor, 'profile.updated', 'user', p_actor::text);
end $$;

create function public.finish_onboarding(p_actor uuid) returns void language sql set search_path = '' as $$
  update public.profiles set onboarded_at = coalesce(onboarded_at, now()) where id = p_actor;
$$;

create function public.save_organisation(p_actor uuid, p_name text, p_website text, p_industry text, p_description text) returns uuid
language plpgsql set search_path = '' as $$
declare v_org uuid; v_owner boolean; v_old text;
begin
  perform public.require_role(p_actor, 'recruiter');
  select m.org_id, m.is_owner, o.name into v_org, v_owner, v_old from public.employer_members m
    join public.employer_organisations o on o.id = m.org_id where m.user_id = p_actor;
  if v_org is null then
    insert into public.employer_organisations (name, website, industry, description)
    values (trim(p_name), nullif(trim(p_website), ''), nullif(trim(p_industry), ''), nullif(trim(p_description), '')) returning id into v_org;
    insert into public.employer_members (org_id, user_id, is_owner) values (v_org, p_actor, true);
    perform public.audit(p_actor, 'organisation.created', 'organisation', v_org::text);
  else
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

-- ================================================================ sessions
create function public.import_session(p_actor uuid, p_source text, p_session jsonb, p_demo boolean) returns uuid
language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  perform public.require_role(p_actor, 'candidate');
  if not exists (select 1 from public.session_sources where id = p_source and is_enabled) then
    perform public.fail('XS409', 'This session source is not enabled.');
  end if;
  insert into public.candidate_sessions (candidate_id, source_id, external_ref, title, task_summary, started_at, ended_at, is_demo)
  values (p_actor, p_source, p_session ->> 'ref', p_session ->> 'title', p_session ->> 'taskSummary',
          (p_session ->> 'startedAt')::timestamptz, (p_session ->> 'endedAt')::timestamptz, p_demo)
  on conflict (candidate_id, source_id, external_ref) do nothing returning id into v_id;
  return v_id;
end $$;

create function public.record_consent(p_actor uuid, p_session uuid, p_granted boolean, p_purpose text,
  p_types public.event_type[], p_notice text) returns void language plpgsql set search_path = '' as $$
declare s public.candidate_sessions;
begin
  perform public.require_role(p_actor, 'candidate');
  select * into s from public.candidate_sessions where id = p_session and candidate_id = p_actor for update;
  if s.id is null then perform public.fail('XS404', 'Session not found.'); end if;
  if s.status = 'processing' and s.updated_at > now() - interval '5 minutes' then
    perform public.fail('XS409', 'This session is already being processed.');
  end if;
  if p_granted and cardinality(p_types) = 0 then perform public.fail('XS422', 'Choose at least one event type.'); end if;

  insert into public.session_consents (session_id, candidate_id, granted, purpose, event_types, notice_version)
  values (p_session, p_actor, p_granted, p_purpose, case when p_granted then p_types else '{}' end, p_notice);

  if p_granted then
    update public.candidate_sessions set status = 'processing', purpose = p_purpose,
      consented_event_types = p_types, consent_at = now() where id = p_session;
  elsif s.status in ('available', 'declined', 'failed') then
    -- Declining stores the answer and nothing else. No events are fetched.
    update public.candidate_sessions set status = 'declined', purpose = null,
      consented_event_types = '{}', consent_at = null where id = p_session;
  end if;
  perform public.audit(p_actor, case when p_granted then 'consent.granted' else 'consent.declined' end, 'session', p_session::text,
    jsonb_build_object('purpose', p_purpose, 'event_types', case when p_granted then to_jsonb(p_types) else '[]'::jsonb end));
end $$;

create function public.fail_session(p_actor uuid, p_session uuid) returns void language sql set search_path = '' as $$
  update public.candidate_sessions set status = 'failed' where id = p_session and candidate_id = p_actor and status = 'processing';
$$;

-- Persists a whole workflow result, or nothing.
create function public.store_workflow_result(p_actor uuid, p_session uuid, p_result jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  s public.candidate_sessions; e jsonb; c jsonb; l jsonb; f jsonb;
  v_run uuid; v_claim uuid; v_flagged int := 0; v_context int := 0; v_supported int := 0;
begin
  select * into s from public.candidate_sessions where id = p_session and candidate_id = p_actor for update;
  if s.id is null then perform public.fail('XS404', 'Session not found.'); end if;
  if s.status <> 'processing' then perform public.fail('XS409', 'Consent is required before processing.'); end if;

  -- Defence in depth: never store a type the candidate did not agree to.
  if exists (select 1 from jsonb_array_elements(p_result -> 'events') x
             where not ((x ->> 'type')::public.event_type = any (s.consented_event_types))) then
    perform public.fail('XS403', 'Result contains events outside the given consent.');
  end if;

  insert into public.workflow_runs (session_id, engine, text_provider, text_model, steps, started_at, finished_at)
  values (p_session, p_result -> 'run' ->> 'engine', p_result -> 'run' ->> 'provider', p_result -> 'run' ->> 'model',
          p_result -> 'run' -> 'steps', (p_result -> 'run' ->> 'startedAt')::timestamptz, (p_result -> 'run' ->> 'finishedAt')::timestamptz)
  returning id into v_run;

  update public.review_cases set status = 'closed' where status in ('open', 'awaiting_context', 'appealed')
    and claim_id in (select id from public.skill_claims where session_id = p_session and superseded_at is null
                     and not exists (select 1 from public.skill_cards k where k.claim_id = skill_claims.id));
  update public.skill_claims set superseded_at = now() where session_id = p_session and superseded_at is null
    and not exists (select 1 from public.skill_cards k where k.claim_id = skill_claims.id);

  for e in select * from jsonb_array_elements(p_result -> 'events') loop
    insert into public.session_events (session_id, external_event_id, seq, event_type, occurred_at, data, fingerprint)
    values (p_session, e ->> 'eventId', (e ->> 'seq')::int, (e ->> 'type')::public.event_type,
            (e ->> 'occurredAt')::timestamptz, e -> 'data', e ->> 'fingerprint')
    on conflict (session_id, external_event_id) do nothing;
  end loop;

  for c in select * from jsonb_array_elements(p_result -> 'claims') loop
    -- A claim that already became a card is not redrafted by a second run.
    continue when exists (select 1 from public.skill_claims where session_id = p_session and superseded_at is null and title = c ->> 'title');

    insert into public.skill_claims (session_id, candidate_id, run_id, title, skill_slugs, drafted_text, claim_text,
      summary_en, summary_mr, outcome, checks, limitations, missing_item, context_status, is_demo)
    values (p_session, p_actor, v_run, c ->> 'title', array(select jsonb_array_elements_text(c -> 'skillSlugs')),
      c ->> 'draftedText', c ->> 'claimText', c ->> 'summaryEn', c ->> 'summaryMr', (c ->> 'outcome')::public.claim_outcome,
      c -> 'checks', c -> 'limitations', c ->> 'missingItem',
      case when c ->> 'outcome' = 'needs_context' then 'requested' else 'none' end, s.is_demo)
    returning id into v_claim;

    for l in select * from jsonb_array_elements(c -> 'evidence') loop
      insert into public.claim_evidence_links (claim_id, event_id, role, validation_result)
      select v_claim, ev.id, (l ->> 'role')::public.evidence_role, l ->> 'result'
      from public.session_events ev where ev.session_id = p_session and ev.external_event_id = l ->> 'eventId';
      if not found then perform public.fail('XS422', 'A claim referenced an event that does not exist.'); end if;
    end loop;

    for f in select * from jsonb_array_elements(c -> 'flags') loop
      insert into public.authenticity_flags (claim_id, code, reason, event_refs, confidence, uncertainty, innocent_explanation, next_step)
      values (v_claim, f ->> 'code', f ->> 'reason', array(select jsonb_array_elements_text(f -> 'eventRefs')),
              f ->> 'confidence', f ->> 'uncertainty', f ->> 'innocentExplanation', f ->> 'nextStep');
    end loop;

    if c ->> 'outcome' = 'flagged' then
      v_flagged := v_flagged + 1;
      insert into public.review_cases (claim_id, candidate_id, kind, reason, is_demo)
      values (v_claim, p_actor, 'authenticity', c -> 'flags' -> 0 ->> 'reason', s.is_demo);
    elsif c ->> 'outcome' = 'needs_context' then v_context := v_context + 1;
    else v_supported := v_supported + 1;
    end if;
  end loop;

  update public.session_events ev set processing_status = case
      when exists (select 1 from public.claim_evidence_links k where k.event_id = ev.id and k.role = 'flagged') then 'flagged'
      when exists (select 1 from public.claim_evidence_links k where k.event_id = ev.id) then 'linked' else 'processed' end
    where ev.session_id = p_session;
  update public.candidate_sessions set status = 'processed', processed_at = now(), stats = p_result -> 'stats' where id = p_session;

  perform public.notify_user(p_actor, 'Session processed',
    format('%s supported, %s need context, %s sent for human review.', v_supported, v_context, v_flagged), '/dashboard/sessions/' || p_session);
  perform public.audit(p_actor, 'session.processed', 'session', p_session::text,
    jsonb_build_object('supported', v_supported, 'needs_context', v_context, 'flagged', v_flagged, 'provider', p_result -> 'run' ->> 'provider'));
end $$;

create function public.delete_session_data(p_actor uuid, p_session uuid) returns void language plpgsql set search_path = '' as $$
begin
  perform 1 from public.candidate_sessions where id = p_session and candidate_id = p_actor for update;
  if not found then perform public.fail('XS404', 'Session not found.'); end if;
  -- Unsigned drafts go with their evidence. Signed cards stay until revoked.
  delete from public.skill_card_versions v using public.skill_cards k, public.skill_claims c
    where v.card_id = k.id and k.claim_id = c.id and c.session_id = p_session and v.status <> 'signed';
  delete from public.skill_cards k using public.skill_claims c where k.claim_id = c.id and c.session_id = p_session
    and not exists (select 1 from public.skill_card_versions v where v.card_id = k.id);
  delete from public.candidate_sessions where id = p_session;
  perform public.audit(p_actor, 'session.deleted', 'session', p_session::text);
end $$;

-- ================================================================ claims and cards
create function public.submit_context(p_actor uuid, p_claim uuid, p_declined boolean, p_body text) returns void
language plpgsql set search_path = '' as $$
declare c public.skill_claims; v_case uuid;
begin
  select * into c from public.skill_claims where id = p_claim and candidate_id = p_actor for update;
  if c.id is null then perform public.fail('XS404', 'Claim not found.'); end if;
  if c.superseded_at is not null then perform public.fail('XS409', 'This claim was replaced by a newer run.'); end if;
  select id into v_case from public.review_cases where claim_id = p_claim and status in ('open', 'awaiting_context', 'appealed');
  if c.outcome not in ('needs_context', 'flagged') and not exists (select 1 from public.review_cases where id = v_case and status = 'awaiting_context') then perform public.fail('XS409', 'This claim is not waiting for context.'); end if;

  insert into public.claim_contexts (claim_id, candidate_id, declined, body) values (p_claim, p_actor, p_declined, nullif(trim(p_body), ''));
  update public.skill_claims set context_status = case when p_declined then 'declined' else 'provided' end where id = p_claim;
  if not p_declined then
    if v_case is null then
      insert into public.review_cases (claim_id, candidate_id, kind, reason, is_demo)
      values (p_claim, p_actor, 'context', 'Candidate supplied context for: ' || coalesce(c.missing_item, c.title), c.is_demo);
    else
      update public.review_cases set status = 'open' where id = v_case and status = 'awaiting_context';
    end if;
  elsif v_case is not null then
    -- Declining is allowed and is not evidence of anything; the reviewer decides on what exists.
    update public.review_cases set status = 'open' where id = v_case and status = 'awaiting_context';
  end if;
  perform public.audit(p_actor, case when p_declined then 'context.declined' else 'context.provided' end, 'claim', p_claim::text);
end $$;

create function public.create_card(p_actor uuid, p_claim uuid, p_content jsonb, p_expires timestamptz) returns uuid
language plpgsql set search_path = '' as $$
declare c public.skill_claims; v_card uuid;
begin
  perform public.require_role(p_actor, 'candidate');
  select * into c from public.skill_claims where id = p_claim and candidate_id = p_actor for update;
  if c.id is null then perform public.fail('XS404', 'Claim not found.'); end if;
  if c.superseded_at is not null then perform public.fail('XS409', 'This claim was replaced by a newer run.'); end if;
  if c.outcome = 'rejected' then perform public.fail('XS409', 'A reviewer did not support this claim, so it cannot become a card.'); end if;
  if exists (select 1 from public.skill_cards where claim_id = p_claim and status <> 'revoked') then
    perform public.fail('XS409', 'This claim already has a card.');
  end if;
  if p_expires is not null and p_expires <= now() then perform public.fail('XS422', 'Expiry must be in the future.'); end if;
  insert into public.skill_cards (candidate_id, claim_id, subject_ref, title, skill_slugs, expires_at, is_demo)
  values (p_actor, p_claim, 'sub_' || replace(gen_random_uuid()::text, '-', ''), c.title, c.skill_slugs, p_expires, c.is_demo) returning id into v_card;
  insert into public.skill_card_versions (card_id, version, content, change_note) values (v_card, 1, p_content, 'First version');
  perform public.audit(p_actor, 'card.created', 'card', v_card::text);
  return v_card;
end $$;

-- Keeps an unsigned draft in step with its claim after human review.
create function public.refresh_draft(p_claim uuid, p_note text) returns void language plpgsql set search_path = '' as $$
declare c public.skill_claims; k public.skill_cards; v public.skill_card_versions; v_content jsonb;
begin
  select * into c from public.skill_claims where id = p_claim;
  select * into k from public.skill_cards where claim_id = p_claim and status <> 'revoked' for update;
  if k.id is null then return; end if;
  select * into v from public.skill_card_versions where card_id = k.id order by version desc limit 1;
  v_content := v.content || jsonb_build_object('claim', c.claim_text, 'outcome', c.outcome, 'humanReviewed', c.human_reviewed,
    'limitations', c.limitations, 'summary', jsonb_build_object('en', c.summary_en, 'mr', c.summary_mr));
  if v_content = v.content then return; end if;
  if v.status = 'draft' then
    update public.skill_card_versions set content = v_content, change_note = p_note where id = v.id;
  else
    if v.status = 'approved' then update public.skill_card_versions set status = 'rejected' where id = v.id; end if;
    insert into public.skill_card_versions (card_id, version, content, change_note) values (k.id, v.version + 1, v_content, p_note);
  end if;
end $$;

create function public.approve_version(p_actor uuid, p_card uuid, p_version int, p_approve boolean) returns void
language plpgsql set search_path = '' as $$
declare k public.skill_cards; v public.skill_card_versions; v_outcome public.claim_outcome;
begin
  select * into k from public.skill_cards where id = p_card and candidate_id = p_actor for update;
  if k.id is null then perform public.fail('XS404', 'Card not found.'); end if;
  if k.status = 'revoked' then perform public.fail('XS409', 'This card is revoked.'); end if;
  select * into v from public.skill_card_versions where card_id = p_card and version = p_version for update;
  if v.id is null then perform public.fail('XS404', 'Version not found.'); end if;
  if v.status not in ('draft', 'approved') or (p_approve and v.status = 'approved') then
    perform public.fail('XS409', 'This version has already been decided.');
  end if;
  if p_approve then
    select outcome into v_outcome from public.skill_claims where id = k.claim_id;
    if v_outcome is distinct from 'supported' then
      perform public.fail('XS409', 'Only a supported claim can be approved for signing.');
    end if;
    if exists (select 1 from public.review_cases where claim_id = k.claim_id and status in ('open', 'awaiting_context', 'appealed')) then
      perform public.fail('XS409', 'This claim is still under review.');
    end if;
    update public.skill_card_versions set status = 'approved', approved_at = now() where id = v.id;
  else
    update public.skill_card_versions set status = 'rejected' where id = v.id;
    -- Rejecting the only draft removes the card so the claim can be used again later.
    if not exists (select 1 from public.skill_card_versions where card_id = p_card and status <> 'rejected') then
      delete from public.skill_card_versions where card_id = p_card;
      delete from public.skill_cards where id = p_card;
    end if;
  end if;
  perform public.audit(p_actor, case when p_approve then 'card.approved' else 'card.draft_rejected' end, 'card', p_card::text, jsonb_build_object('version', p_version));
end $$;

create function public.store_signature(p_actor uuid, p_card uuid, p_version int, p_payload jsonb, p_hash text,
  p_signature text, p_key text, p_signed_at timestamptz) returns void language plpgsql set search_path = '' as $$
declare k public.skill_cards; v public.skill_card_versions; v_outcome public.claim_outcome;
begin
  select * into k from public.skill_cards where id = p_card and candidate_id = p_actor for update;
  if k.id is null then perform public.fail('XS404', 'Card not found.'); end if;
  if k.status = 'revoked' then perform public.fail('XS409', 'This card is revoked.'); end if;
  select * into v from public.skill_card_versions where card_id = p_card and version = p_version for update;
  if v.id is null or v.status <> 'approved' then perform public.fail('XS409', 'Approve this version before signing.'); end if;
  select outcome into v_outcome from public.skill_claims where id = k.claim_id;
  if v_outcome is distinct from 'supported' then perform public.fail('XS409', 'Only a supported claim can be signed.'); end if;
  if exists (select 1 from public.review_cases where claim_id = k.claim_id and status in ('open', 'awaiting_context', 'appealed')) then
    perform public.fail('XS409', 'This claim is still under review.');
  end if;
  if not exists (select 1 from public.signing_public_keys where key_id = p_key and status = 'active') then
    perform public.fail('XS409', 'The signing key is not active in the key registry.');
  end if;
  if p_payload ->> 'cardId' <> p_card::text or (p_payload ->> 'version')::int <> p_version
     or p_payload ->> 'claim' is distinct from v.content ->> 'claim' then
    perform public.fail('XS422', 'The payload does not match the approved version.');
  end if;
  update public.skill_card_versions set status = 'signed', payload = p_payload, payload_hash = p_hash,
    signature = p_signature, key_id = p_key, signed_at = p_signed_at where id = v.id;
  update public.skill_cards set status = 'signed', current_version = p_version where id = p_card;
  perform public.audit(p_actor, 'card.signed', 'card', p_card::text, jsonb_build_object('version', p_version, 'key_id', p_key, 'payload_hash', p_hash));
  perform public.notify_user(p_actor, 'Skill card signed', format('%s, version %s', k.title, p_version), '/dashboard/cards/' || p_card);
end $$;

create function public.request_correction(p_actor uuid, p_card uuid, p_note text) returns void language plpgsql set search_path = '' as $$
declare k public.skill_cards;
begin
  select * into k from public.skill_cards where id = p_card and candidate_id = p_actor for update;
  if k.id is null then perform public.fail('XS404', 'Card not found.'); end if;
  if k.status = 'revoked' then perform public.fail('XS409', 'This card is revoked.'); end if;
  if k.claim_id is null then perform public.fail('XS409', 'The evidence for this card was deleted, so it cannot be corrected. You can revoke it.'); end if;
  if exists (select 1 from public.review_cases where claim_id = k.claim_id and status in ('open', 'awaiting_context', 'appealed')) then
    perform public.fail('XS409', 'This claim is already under review.');
  end if;
  insert into public.review_cases (claim_id, candidate_id, kind, reason, is_demo)
  values (k.claim_id, p_actor, 'correction', 'Candidate asked for a correction: ' || trim(p_note), k.is_demo);
  perform public.audit(p_actor, 'card.correction_requested', 'card', p_card::text);
end $$;

create function public.revoke_card(p_actor uuid, p_card uuid, p_reason text) returns void language plpgsql set search_path = '' as $$
declare k public.skill_cards;
begin
  select * into k from public.skill_cards where id = p_card and candidate_id = p_actor for update;
  if k.id is null then perform public.fail('XS404', 'Card not found.'); end if;
  if k.status <> 'signed' then perform public.fail('XS409', 'Only a signed card can be revoked.'); end if;
  update public.skill_cards set status = 'revoked', revoked_at = now(), revoked_reason = nullif(trim(p_reason), ''), is_listed = false where id = p_card;
  perform public.audit(p_actor, 'card.revoked', 'card', p_card::text);
end $$;

create function public.set_card_listing(p_actor uuid, p_card uuid, p_listed boolean) returns void language plpgsql set search_path = '' as $$
begin
  update public.skill_cards set is_listed = p_listed where id = p_card and candidate_id = p_actor and (status = 'signed' or not p_listed);
  if not found then perform public.fail('XS409', 'Only your own signed cards can be listed.'); end if;
  perform public.audit(p_actor, case when p_listed then 'card.listed' else 'card.unlisted' end, 'card', p_card::text);
end $$;

-- ================================================================ sharing
create function public.create_share_link(p_actor uuid, p_card uuid, p_link uuid, p_hash text, p_label text, p_expires timestamptz) returns void
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.skill_cards where id = p_card and candidate_id = p_actor;
  if not found then perform public.fail('XS404', 'Card not found.'); end if;
  if p_expires is not null and p_expires <= now() then perform public.fail('XS422', 'Expiry must be in the future.'); end if;
  insert into public.card_share_links (id, card_id, token_hash, label, expires_at) values (p_link, p_card, p_hash, trim(p_label), p_expires);
  perform public.audit(p_actor, 'share_link.created', 'card', p_card::text, jsonb_build_object('link_id', p_link, 'expires_at', p_expires));
end $$;

create function public.revoke_share_link(p_actor uuid, p_link uuid) returns void language plpgsql set search_path = '' as $$
declare v_card uuid;
begin
  update public.card_share_links l set revoked_at = now() from public.skill_cards k
    where l.id = p_link and k.id = l.card_id and k.candidate_id = p_actor and l.revoked_at is null returning l.card_id into v_card;
  if v_card is null then perform public.fail('XS404', 'Link not found.'); end if;
  perform public.audit(p_actor, 'share_link.revoked', 'card', v_card::text, jsonb_build_object('link_id', p_link));
end $$;

create function public.grant_access(p_actor uuid, p_card uuid, p_org uuid, p_fields text[], p_expires timestamptz) returns uuid
language plpgsql set search_path = '' as $$
declare k public.skill_cards; v_id uuid;
begin
  select * into k from public.skill_cards where id = p_card and candidate_id = p_actor for update;
  if k.id is null then perform public.fail('XS404', 'Card not found.'); end if;
  if k.status <> 'signed' then perform public.fail('XS409', 'Only a signed card can be shared with an employer.'); end if;
  if not exists (select 1 from public.employer_organisations where id = p_org and status <> 'suspended') then
    perform public.fail('XS404', 'Employer not found.');
  end if;
  if p_expires is not null and p_expires <= now() then perform public.fail('XS422', 'Expiry must be in the future.'); end if;
  -- Changing a grant closes the old row and opens a new one, so history is never edited.
  update public.employer_access_grants set revoked_at = now() where org_id = p_org and card_id = p_card and revoked_at is null;
  insert into public.employer_access_grants (candidate_id, org_id, card_id, identity_fields, expires_at)
  values (p_actor, p_org, p_card, p_fields, p_expires) returning id into v_id;
  perform public.audit(p_actor, 'access.granted', 'grant', v_id::text, jsonb_build_object('org_id', p_org, 'card_id', p_card, 'fields', p_fields, 'expires_at', p_expires));
  perform public.notify_org(p_org, 'A candidate shared a skill card', k.title, '/employer/cards/' || p_card);
  return v_id;
end $$;

create function public.revoke_grant(p_actor uuid, p_grant uuid) returns void language plpgsql set search_path = '' as $$
declare g public.employer_access_grants;
begin
  update public.employer_access_grants set revoked_at = now() where id = p_grant and candidate_id = p_actor and revoked_at is null returning * into g;
  if g.id is null then perform public.fail('XS404', 'Active grant not found.'); end if;
  perform public.audit(p_actor, 'access.revoked', 'grant', p_grant::text, jsonb_build_object('org_id', g.org_id, 'card_id', g.card_id));
  perform public.notify_org(g.org_id, 'A candidate ended your access', 'Identity and shared card details are no longer available to you.', '/employer/shared');
end $$;

create function public.request_access(p_actor uuid, p_card uuid, p_fields text[], p_message text) returns uuid
language plpgsql set search_path = '' as $$
declare v_org uuid; k public.skill_cards; v_id uuid; v_name text;
begin
  v_org := public.require_org(p_actor, true);
  select * into k from public.skill_cards where id = p_card and status = 'signed' and candidate_id is not null and (is_listed or exists (
    select 1 from public.employer_access_grants g where g.card_id = p_card and g.org_id = v_org and g.revoked_at is null and (g.expires_at is null or g.expires_at > now())));
  if k.id is null then perform public.fail('XS404', 'Card not found.'); end if;
  if exists (select 1 from public.access_requests where org_id = v_org and card_id = p_card and status = 'pending') then
    perform public.fail('XS409', 'Your organisation already has a pending request for this card.');
  end if;
  if exists (select 1 from public.access_requests where org_id = v_org and card_id = p_card and status = 'declined' and responded_at > now() - interval '30 days') then
    perform public.fail('XS409', 'The candidate declined recently. You can ask again 30 days after their answer.');
  end if;
  insert into public.access_requests (org_id, requested_by, candidate_id, card_id, fields, message)
  values (v_org, p_actor, k.candidate_id, p_card, p_fields, trim(p_message)) returning id into v_id;
  select name into v_name from public.employer_organisations where id = v_org;
  perform public.notify_user(k.candidate_id, 'Identity access requested', v_name || ' asked to see some of your identity details.', '/dashboard/sharing');
  perform public.audit(p_actor, 'access.requested', 'access_request', v_id::text, jsonb_build_object('org_id', v_org, 'card_id', p_card, 'fields', p_fields));
  return v_id;
end $$;

create function public.respond_access_request(p_actor uuid, p_request uuid, p_approve boolean, p_fields text[], p_expires timestamptz) returns void
language plpgsql set search_path = '' as $$
declare r public.access_requests;
begin
  select * into r from public.access_requests where id = p_request and candidate_id = p_actor and status = 'pending' for update;
  if r.id is null then perform public.fail('XS404', 'Pending request not found.'); end if;
  if p_approve and not (p_fields <@ r.fields and cardinality(p_fields) > 0) then
    perform public.fail('XS422', 'Choose at least one of the requested fields.');
  end if;
  update public.access_requests set status = case when p_approve then 'approved'::public.request_status else 'declined' end, responded_at = now() where id = p_request;
  if p_approve then
    perform public.grant_access(p_actor, r.card_id, r.org_id, p_fields, p_expires);
  else
    perform public.notify_org(r.org_id, 'Access request declined', 'The candidate chose not to share identity details.', '/employer/requests');
    perform public.audit(p_actor, 'access.declined', 'access_request', p_request::text);
  end if;
end $$;

-- The ONLY path from an employer to identity data. Returns granted fields and
-- nothing else, and records the view for the candidate's privacy centre.
create function public.get_authorised_identity(p_actor uuid, p_card uuid) returns jsonb language plpgsql set search_path = '' as $$
declare v_org uuid; g public.employer_access_grants; v_out jsonb;
begin
  v_org := public.require_org(p_actor);
  select * into g from public.employer_access_grants where org_id = v_org and card_id = p_card
    and revoked_at is null and (expires_at is null or expires_at > now());
  if g.id is null or cardinality(g.identity_fields) = 0 then return null; end if;
  select jsonb_object_agg(kv.key, kv.value) into v_out
    from public.candidate_identities ci, jsonb_each(to_jsonb(ci)) kv
    where ci.user_id = g.candidate_id and kv.key = any (g.identity_fields);
  if not exists (select 1 from public.identity_access_events where candidate_id = g.candidate_id and org_id = v_org
                 and viewed_by = p_actor and fields = g.identity_fields and created_at > now() - interval '10 minutes') then
    insert into public.identity_access_events (candidate_id, org_id, viewed_by, fields) values (g.candidate_id, v_org, p_actor, g.identity_fields);
    perform public.audit(p_actor, 'identity.viewed', 'grant', g.id::text, jsonb_build_object('org_id', v_org, 'fields', g.identity_fields));
  end if;
  return v_out;
end $$;

-- ================================================================ discovery and verification
-- Ranks by skill match, then evidence, then recency. College is not readable here and must not become so.
create function public.search_cards(p_actor uuid, p_query text, p_category text, p_state text, p_evidence public.event_type, p_limit int, p_offset int)
returns table (card_id uuid, handle text, title text, skill_slugs text[], claim text, evidence_count int, version int, signed_at timestamptz,
               state text, human_reviewed boolean, is_demo boolean, shared_with_me boolean, total bigint)
language plpgsql stable set search_path = '' as $$
declare v_org uuid; q text := '%' || replace(replace(replace(lower(trim(coalesce(p_query, ''))), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  v_org := public.require_org(p_actor, true);
  return query
  with base as (
    select k.id, p.handle, k.title, k.skill_slugs, v.payload, v.version, v.signed_at, k.is_demo,
      jsonb_array_length(v.payload -> 'evidence') as n,
      case when k.expires_at <= now() then 'expired'
           when exists (select 1 from public.review_cases rc where rc.claim_id = k.claim_id and rc.status in ('open','awaiting_context','appealed')) then 'review_pending'
           else 'signed' end as st,
      exists (select 1 from public.employer_access_grants g where g.card_id = k.id and g.org_id = v_org and g.revoked_at is null
              and (g.expires_at is null or g.expires_at > now())) as shared
    from public.skill_cards k join public.skill_card_versions v on v.card_id = k.id and v.version = k.current_version
    join public.profiles p on p.id = k.candidate_id
    where k.status = 'signed' and k.is_listed and p.status = 'active'
      and (p_category is null or exists (select 1 from public.skills s join public.skill_categories c on c.id = s.category_id
           where c.slug = p_category and s.slug = any (k.skill_slugs)))
      and (p_evidence is null or exists (select 1 from jsonb_array_elements(v.payload -> 'evidence') x where x ->> 'type' = p_evidence::text))
  ), scored as (
    select b.*, case when lower(b.title) like q or exists (select 1 from public.skills s where s.slug = any (b.skill_slugs) and lower(s.name) like q) then 2
                     when lower(b.payload ->> 'claim') like q then 1 else 0 end as score from base b
  )
  select s.id, s.handle, s.title, s.skill_slugs, s.payload ->> 'claim', s.n, s.version, s.signed_at, s.st,
         coalesce((s.payload ->> 'humanReviewed')::boolean, false), s.is_demo, s.shared, count(*) over ()
  from scored s where s.score > 0 and (p_state is null or s.st = p_state)
  order by s.score desc, s.n desc, s.signed_at desc limit least(p_limit, 50) offset greatest(p_offset, 0);
end $$;

-- Everything the public verification page may know. Returns null when the
-- viewer has no route to this card, so a guessed ID and a missing ID look alike.
create function public.get_card_for_verification(p_card uuid, p_token_hash text, p_viewer uuid) returns jsonb
language plpgsql stable set search_path = '' as $$
declare k public.skill_cards; v_org uuid; v_grant public.employer_access_grants; v_ok boolean; v public.skill_card_versions; v_outcome text; v_review boolean;
begin
  select * into k from public.skill_cards where id = p_card;
  if k.id is null then return null; end if;
  if p_viewer is not null then
    select m.org_id into v_org from public.employer_members m join public.employer_organisations o on o.id = m.org_id
      where m.user_id = p_viewer and o.status <> 'suspended';
    select * into v_grant from public.employer_access_grants g where g.card_id = p_card and g.org_id = v_org and g.revoked_at is null
      and (g.expires_at is null or g.expires_at > now());
  end if;
  v_ok := k.is_listed or v_grant.id is not null or (p_viewer is not null and k.candidate_id = p_viewer)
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

create function public.log_verification(p_card uuid, p_version int, p_result text, p_ms int, p_org uuid, p_viewer uuid) returns void
language sql set search_path = '' as $$
  insert into public.verification_events (card_id, version, result, duration_ms, org_id, verified_by) values (p_card, p_version, p_result, p_ms, p_org, p_viewer);
$$;

-- ================================================================ human review
create function public.claim_case(p_actor uuid, p_case uuid) returns void language plpgsql set search_path = '' as $$
declare rc public.review_cases;
begin
  perform public.require_role(p_actor, 'reviewer');
  select * into rc from public.review_cases where id = p_case for update;
  if rc.id is null then perform public.fail('XS404', 'Case not found.'); end if;
  if rc.assigned_to = p_actor then return; end if;
  if rc.assigned_to is not null or rc.status not in ('open', 'appealed') then perform public.fail('XS409', 'Another reviewer has this case.'); end if;
  if rc.candidate_id = p_actor then perform public.fail('XS403', 'You cannot review your own work.'); end if;
  if rc.status = 'appealed' and exists (select 1 from public.reviewer_decisions where case_id = p_case and reviewer_id = p_actor) then
    perform public.fail('XS403', 'An appeal must be handled by a reviewer who did not decide the case before.');
  end if;
  update public.review_cases set assigned_to = p_actor where id = p_case;
  perform public.audit(p_actor, 'review.claimed', 'review_case', p_case::text);
end $$;

create function public.record_decision(p_actor uuid, p_case uuid, p_decision public.decision_type, p_reason text, p_corrected text, p_corrected_mr text) returns void
language plpgsql set search_path = '' as $$
declare rc public.review_cases; ap public.appeals; c public.skill_claims; v_new public.claim_outcome; v_title text;
begin
  perform public.require_role(p_actor, 'reviewer');
  select * into rc from public.review_cases where id = p_case for update;
  if rc.id is null or rc.assigned_to is distinct from p_actor then perform public.fail('XS403', 'This case is not assigned to you.'); end if;
  if rc.status not in ('open', 'appealed') then perform public.fail('XS409', 'This case is not open for a decision.'); end if;
  select * into ap from public.appeals where case_id = p_case and status = 'open' for update;
  select * into c from public.skill_claims where id = rc.claim_id for update;
  if p_decision = 'correct' and char_length(trim(coalesce(p_corrected, ''))) < 10 then perform public.fail('XS422', 'Write the corrected claim.'); end if;

  insert into public.reviewer_decisions (case_id, appeal_id, reviewer_id, decision, reason, corrected_text)
  values (p_case, ap.id, p_actor, p_decision, trim(p_reason), case when p_decision = 'correct' then trim(p_corrected) end);

  if p_decision = 'request_context' then
    if ap.id is not null then perform public.fail('XS409', 'Decide the appeal on the information already provided.'); end if;
    update public.review_cases set status = 'awaiting_context' where id = p_case;
    update public.skill_claims set context_status = 'requested', missing_item = trim(p_reason),
      outcome = case when outcome = 'supported' then outcome else 'needs_context' end where id = c.id;
    v_title := 'A reviewer needs more context';
  else
    v_new := case when p_decision = 'reject' then 'rejected'::public.claim_outcome else 'supported' end;
    update public.skill_claims set outcome = v_new, human_reviewed = true, missing_item = null,
      claim_text = case when p_decision = 'correct' then trim(p_corrected) else claim_text end,
      summary_en = case when p_decision = 'correct' then trim(p_corrected) else summary_en end,
      -- No machine translation of a human correction: fall back to English unless the reviewer wrote Marathi.
      summary_mr = case when p_decision = 'correct' then coalesce(nullif(trim(p_corrected_mr), ''), '') else summary_mr end,
      limitations = case when p_decision = 'reject' then limitations
        else limitations || jsonb_build_array('A human reviewer assessed this claim. The automated checks alone did not settle it.') end
    where id = c.id;
    if ap.id is not null then
      update public.appeals set status = case when p_decision = 'reject' then 'upheld'::public.appeal_status else 'overturned' end, decided_at = now() where id = ap.id;
      update public.review_cases set status = 'closed' where id = p_case;
    else
      update public.review_cases set status = 'decided' where id = p_case;
    end if;
    if p_decision <> 'reject' then
      perform public.refresh_draft(c.id, case when p_decision = 'correct' then 'Corrected after human review' else 'Updated after human review' end);
    end if;
    v_title := case p_decision when 'reject' then 'A reviewer did not support this claim'
      when 'correct' then 'A reviewer corrected your claim' else 'A reviewer supported your claim' end;
  end if;
  perform public.notify_user(rc.candidate_id, v_title, c.title, '/dashboard/reviews/' || p_case);
  perform public.audit(p_actor, 'review.decided', 'review_case', p_case::text,
    jsonb_build_object('decision', p_decision, 'appeal_id', ap.id, 'previous_outcome', c.outcome, 'previous_claim', c.claim_text));
end $$;

create function public.submit_appeal(p_actor uuid, p_case uuid, p_reason text) returns void language plpgsql set search_path = '' as $$
declare rc public.review_cases;
begin
  select * into rc from public.review_cases where id = p_case and candidate_id = p_actor for update;
  if rc.id is null then perform public.fail('XS404', 'Case not found.'); end if;
  if rc.status <> 'decided' then perform public.fail('XS409', 'You can appeal once a reviewer has decided the case.'); end if;
  if exists (select 1 from public.review_cases where claim_id = rc.claim_id and id <> p_case and status in ('open', 'awaiting_context', 'appealed')) then
    perform public.fail('XS409', 'This claim already has another open case.');
  end if;
  insert into public.appeals (case_id, candidate_id, reason) values (p_case, p_actor, trim(p_reason));
  update public.review_cases set status = 'appealed', assigned_to = null where id = p_case;
  perform public.audit(p_actor, 'appeal.submitted', 'review_case', p_case::text);
end $$;

-- ================================================================ administration
create function public.admin_set_role(p_actor uuid, p_user uuid, p_role public.app_role, p_grant boolean) returns void language plpgsql set search_path = '' as $$
begin
  perform public.require_role(p_actor, 'admin');
  if p_user = p_actor and p_role = 'admin' and not p_grant then perform public.fail('XS409', 'You cannot remove your own administrator role.'); end if;
  if p_grant then
    insert into public.user_roles (user_id, role, granted_by) values (p_user, p_role, p_actor) on conflict (user_id, role) do nothing;
  else
    delete from public.user_roles where user_id = p_user and role = p_role;
  end if;
  perform public.audit(p_actor, case when p_grant then 'role.granted' else 'role.removed' end, 'user', p_user::text, jsonb_build_object('role', p_role));
end $$;

create function public.admin_set_user_status(p_actor uuid, p_user uuid, p_status public.account_status) returns void language plpgsql set search_path = '' as $$
begin
  perform public.require_role(p_actor, 'admin');
  if p_user = p_actor then perform public.fail('XS409', 'You cannot suspend your own account.'); end if;
  update public.profiles set status = p_status where id = p_user;
  if not found then perform public.fail('XS404', 'User not found.'); end if;
  perform public.audit(p_actor, 'user.status_changed', 'user', p_user::text, jsonb_build_object('status', p_status));
end $$;

create function public.admin_set_org_status(p_actor uuid, p_org uuid, p_status public.org_status) returns void language plpgsql set search_path = '' as $$
begin
  perform public.require_role(p_actor, 'admin');
  update public.employer_organisations set status = p_status where id = p_org;
  if not found then perform public.fail('XS404', 'Organisation not found.'); end if;
  perform public.notify_org(p_org, 'Organisation status changed', 'Your organisation is now ' || p_status || '.', '/employer/organisation');
  perform public.audit(p_actor, 'organisation.status_changed', 'organisation', p_org::text, jsonb_build_object('status', p_status));
end $$;

create function public.admin_save_category(p_actor uuid, p_id uuid, p_slug text, p_name text, p_name_mr text, p_description text, p_active boolean) returns void
language plpgsql set search_path = '' as $$
begin
  perform public.require_role(p_actor, 'admin');
  if p_id is null then
    insert into public.skill_categories (slug, name, name_mr, description, is_active) values (p_slug, p_name, p_name_mr, p_description, p_active);
  else
    update public.skill_categories set name = p_name, name_mr = p_name_mr, description = p_description, is_active = p_active where id = p_id;
  end if;
  perform public.audit(p_actor, 'category.saved', 'skill_category', p_slug);
exception when unique_violation then
  perform public.fail('XS409', 'A category with this ID already exists.');
end $$;

create function public.admin_set_source(p_actor uuid, p_source text, p_enabled boolean) returns void language plpgsql set search_path = '' as $$
begin
  perform public.require_role(p_actor, 'admin');
  update public.session_sources set is_enabled = p_enabled where id = p_source;
  if not found then perform public.fail('XS404', 'Source not found.'); end if;
  perform public.audit(p_actor, 'source.changed', 'session_source', p_source, jsonb_build_object('enabled', p_enabled));
end $$;

create function public.admin_save_setting(p_actor uuid, p_key text, p_value jsonb) returns void language plpgsql set search_path = '' as $$
begin
  perform public.require_role(p_actor, 'admin');
  insert into public.system_settings (key, value, updated_by) values (p_key, p_value, p_actor)
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by;
  perform public.audit(p_actor, 'setting.saved', 'setting', p_key, p_value);
end $$;

-- p_actor is null when a deployment script registers the key.
create function public.register_key(p_actor uuid, p_key text, p_public text, p_issuer text) returns void language plpgsql set search_path = '' as $$
begin
  if p_actor is not null then perform public.require_role(p_actor, 'admin'); end if;
  insert into public.signing_public_keys (key_id, public_key, issuer_name) values (p_key, p_public, p_issuer) on conflict (key_id) do nothing;
  if found then perform public.audit(p_actor, 'key.registered', 'signing_key', p_key); end if;
end $$;

create function public.admin_set_key_status(p_actor uuid, p_key text, p_status public.key_status) returns void language plpgsql set search_path = '' as $$
declare v_old public.key_status;
begin
  perform public.require_role(p_actor, 'admin');
  select status into v_old from public.signing_public_keys where key_id = p_key for update;
  if v_old is null then perform public.fail('XS404', 'Key not found.'); end if;
  if v_old = 'revoked' then perform public.fail('XS409', 'A revoked key cannot be restored.'); end if;
  update public.signing_public_keys set status = p_status, retired_at = case when p_status = 'active' then null else now() end where key_id = p_key;
  perform public.audit(p_actor, 'key.status_changed', 'signing_key', p_key, jsonb_build_object('from', v_old, 'to', p_status));
end $$;

create function public.verification_stats(p_org uuid) returns jsonb language sql stable set search_path = '' as $$
  with e as (select * from public.verification_events where p_org is null or org_id = p_org)
  select jsonb_build_object(
    'total', count(*), 'valid', count(*) filter (where result = 'valid'), 'invalid', count(*) filter (where result = 'invalid_signature'),
    'revoked', count(*) filter (where result = 'revoked'), 'reviewPending', count(*) filter (where result = 'review_pending'),
    'expired', count(*) filter (where result = 'expired'), 'incomplete', count(*) filter (where result in ('evidence_incomplete', 'not_issued')),
    'averageMs', coalesce(round(avg(duration_ms))::int, 0),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', to_char(d, 'YYYY-MM-DD'),
        'valid', (select count(*) from e where created_at >= d and created_at < d + interval '1 day' and result = 'valid'),
        'other', (select count(*) from e where created_at >= d and created_at < d + interval '1 day' and result <> 'valid')) order by d), '[]')
      from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d)) from e;
$$;

create function public.admin_overview(p_actor uuid) returns jsonb language plpgsql stable set search_path = '' as $$
begin
  perform public.require_role(p_actor, 'admin');
  return jsonb_build_object(
    'users', (select count(*) from public.profiles), 'organisations', (select count(*) from public.employer_organisations),
    'pendingOrganisations', (select count(*) from public.employer_organisations where status = 'pending'),
    'sessionsProcessed', (select count(*) from public.candidate_sessions where status = 'processed'),
    'signedCards', (select count(*) from public.skill_cards where status = 'signed'),
    'revokedCards', (select count(*) from public.skill_cards where status = 'revoked'),
    'outcomes', (select coalesce(jsonb_object_agg(outcome, n), '{}') from (select outcome, count(*) n from public.skill_claims where superseded_at is null group by 1) x),
    'cases', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.review_cases group by 1) x),
    'decisions', (select coalesce(jsonb_object_agg(decision, n), '{}') from (select decision, count(*) n from public.reviewer_decisions group by 1) x),
    'appeals', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.appeals group by 1) x),
    'medianHoursToDecision', (select round((percentile_cont(0.5) within group (order by extract(epoch from (d.first_at - rc.created_at)) / 3600))::numeric, 1)
      from public.review_cases rc join (select case_id, min(created_at) first_at from public.reviewer_decisions group by 1) d on d.case_id = rc.id));
end $$;

-- ================================================================ operations
create function public.consume_rate_limit(p_bucket text, p_limit int, p_window_seconds int) returns boolean language plpgsql set search_path = '' as $$
declare v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds); v_hits int;
begin
  insert into public.rate_limits as r (bucket, window_start) values (p_bucket, v_start)
  on conflict (bucket, window_start) do update set hits = r.hits + 1 returning hits into v_hits;
  if random() < 0.01 then delete from public.rate_limits where window_start < now() - interval '1 day'; end if;
  return v_hits <= p_limit;
end $$;

create function public.mark_notifications_read(p_actor uuid, p_id uuid) returns void language sql set search_path = '' as $$
  update public.notifications set read_at = now() where user_id = p_actor and read_at is null and (p_id is null or id = p_id);
$$;

-- Erases everything personal. Signed records hold no identity; they are revoked
-- and detached, so a copy someone already saved can still be shown as revoked.
create function public.erase_account(p_actor uuid) returns void language plpgsql set search_path = '' as $$
begin
  perform 1 from public.profiles where id = p_actor for update;
  if not found then perform public.fail('XS404', 'Account not found.'); end if;
  if public.actor_has_role(p_actor, 'admin') and (select count(*) from public.user_roles where role = 'admin') = 1 then
    perform public.fail('XS409', 'Assign another administrator before deleting this account.');
  end if;
  delete from public.skill_card_versions v using public.skill_cards k where v.card_id = k.id and k.candidate_id = p_actor and v.status <> 'signed';
  delete from public.skill_cards k where k.candidate_id = p_actor and not exists (select 1 from public.skill_card_versions v where v.card_id = k.id);
  update public.skill_cards set status = 'revoked', revoked_at = coalesce(revoked_at, now()),
    revoked_reason = coalesce(revoked_reason, 'Account closed'), is_listed = false where candidate_id = p_actor;
  perform public.audit(p_actor, 'account.erased', 'user', p_actor::text);
  delete from public.employer_organisations o where exists (select 1 from public.employer_members m where m.org_id = o.id and m.user_id = p_actor)
    and (select count(*) from public.employer_members m where m.org_id = o.id) = 1;
  delete from auth.users where id = p_actor;
end $$;

-- ================================================================ employer views
create function public.employer_shared_cards(p_actor uuid) returns table (grant_id uuid, card_id uuid, handle text, title text, version int,
  identity_fields text[], created_at timestamptz, expires_at timestamptz, ended_at timestamptz, card_status public.card_status, is_demo boolean)
language plpgsql stable set search_path = '' as $$
declare v_org uuid;
begin
  v_org := public.require_org(p_actor);
  return query
  select g.id, case when a.live then k.id end, case when a.live then p.handle end, case when a.live then k.title end, case when a.live then k.current_version end,
    case when a.live then g.identity_fields else '{}'::text[] end, g.created_at, g.expires_at,
    case when a.live then null else least(g.revoked_at, g.expires_at) end, k.status, k.is_demo
  from public.employer_access_grants g join public.skill_cards k on k.id = g.card_id join public.profiles p on p.id = g.candidate_id
  cross join lateral (select g.revoked_at is null and (g.expires_at is null or g.expires_at > now()) as live) a
  where g.org_id = v_org order by a.live desc, g.created_at desc limit 200;
end $$;

-- A candidate as this employer may see them: listed cards plus cards shared with this employer.
create function public.employer_candidate(p_actor uuid, p_handle text) returns jsonb language plpgsql stable set search_path = '' as $$
declare v_org uuid; p public.profiles; v_cards jsonb;
begin
  v_org := public.require_org(p_actor);
  select * into p from public.profiles where handle = p_handle and status = 'active';
  if p.id is null then return null; end if;
  select jsonb_agg(jsonb_build_object('cardId', k.id, 'title', k.title, 'skillSlugs', k.skill_slugs, 'version', k.current_version, 'status', k.status,
      'claim', v.payload ->> 'claim', 'evidenceCount', jsonb_array_length(v.payload -> 'evidence'), 'signedAt', v.signed_at,
      'isDemo', k.is_demo, 'isListed', k.is_listed, 'shared', g.id is not null, 'identityFields', coalesce(to_jsonb(g.identity_fields), '[]')) order by v.signed_at desc)
  into v_cards from public.skill_cards k join public.skill_card_versions v on v.card_id = k.id and v.version = k.current_version
  left join public.employer_access_grants g on g.card_id = k.id and g.org_id = v_org and g.revoked_at is null and (g.expires_at is null or g.expires_at > now())
  where k.candidate_id = p.id and (g.id is not null or (k.is_listed and k.status = 'signed'));
  if v_cards is null then return null; end if;
  return jsonb_build_object('handle', p.handle, 'headline', p.headline, 'isDemo', p.is_demo, 'cards', v_cards);
end $$;

-- How many findable cards mention each skill, for the skill search page.
create function public.listed_skill_counts(p_actor uuid) returns table (slug text, cards bigint, reviewed bigint) language plpgsql stable set search_path = '' as $$
begin
  perform public.require_org(p_actor, true);
  return query select x.s, count(*), count(*) filter (where (v.payload ->> 'humanReviewed')::boolean)
  from public.skill_cards k join public.skill_card_versions v on v.card_id = k.id and v.version = k.current_version
  join public.profiles p on p.id = k.candidate_id cross join lateral unnest(k.skill_slugs) x(s)
  where k.status = 'signed' and k.is_listed and p.status = 'active' group by x.s;
end $$;

create function public.admin_list_users(p_actor uuid, p_query text, p_limit int, p_offset int)
returns table (id uuid, email text, handle text, status public.account_status, roles public.app_role[], organisation text, is_demo boolean, created_at timestamptz, total bigint)
language plpgsql stable set search_path = '' as $$
begin
  perform public.require_role(p_actor, 'admin');
  return query select p.id, u.email::text, p.handle, p.status, array(select r.role from public.user_roles r where r.user_id = p.id order by r.role),
    (select o.name from public.employer_members m join public.employer_organisations o on o.id = m.org_id where m.user_id = p.id), p.is_demo, p.created_at, count(*) over ()
  from public.profiles p join auth.users u on u.id = p.id
  where coalesce(p_query, '') = '' or position(lower(p_query) in lower(u.email)) > 0 or position(lower(p_query) in lower(p.handle)) > 0
  order by p.created_at desc limit least(p_limit, 100) offset greatest(p_offset, 0);
end $$;

-- ------------------------------------------------ privileges
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    -- Policy helpers must be callable by the role the policy runs as.
    if f.proname in ('my_role', 'my_org', 'my_org_can_see_card', 'i_own_card', 'i_can_see_claim', 'i_can_see_event', 'i_can_see_case') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
alter default privileges in schema public revoke execute on functions from public;
-- erase_account removes the login itself, so it needs its owner's rights on auth.users.
alter function public.erase_account(uuid) security definer;
alter function public.admin_list_users(uuid, text, int, int) security definer;
