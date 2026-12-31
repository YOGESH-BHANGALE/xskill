-- Paused agent runs, the search for copied sessions, and the automatic AI setting.

-- One LangGraph checkpoint per session. It holds only events that are already in
-- session_events, and it goes when the session goes.
create table public.workflow_threads (
  session_id uuid primary key references public.candidate_sessions (id) on delete cascade,
  waiting_for text check (waiting_for in ('missing_item', 'human_review', 'candidate_approval')), -- null: finished
  wanted jsonb, -- the one item the source could be asked for
  state jsonb not null,
  revision int not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.workflow_threads enable row level security;
revoke all on public.workflow_threads from anon, authenticated;
grant select (session_id, waiting_for, wanted, updated_at) on public.workflow_threads to authenticated;
grant all on public.workflow_threads to service_role;
create policy read_own on public.workflow_threads for select to authenticated using (
  exists (select 1 from public.candidate_sessions s where s.id = session_id and s.candidate_id = (select auth.uid())));

-- p_revision null starts a new thread. Otherwise the save only counts if nobody else moved the thread meanwhile.
create function public.save_workflow_thread(p_session uuid, p_waiting text, p_wanted jsonb, p_state jsonb, p_revision int) returns void
language plpgsql set search_path = '' as $$
begin
  if p_revision is null then
    insert into public.workflow_threads (session_id, waiting_for, wanted, state) values (p_session, p_waiting, p_wanted, p_state)
    on conflict (session_id) do update set waiting_for = excluded.waiting_for, wanted = excluded.wanted, state = excluded.state,
      revision = public.workflow_threads.revision + 1, updated_at = now();
  else
    update public.workflow_threads set waiting_for = p_waiting, wanted = p_wanted, state = p_state, revision = revision + 1, updated_at = now()
      where session_id = p_session and revision = p_revision;
    if not found then perform public.fail('XS409', 'This session was changed by something else. Reload the page.'); end if;
  end if;
end $$;

-- Finds the earlier session that shares the most measurements. Returns no session, claim or person.
-- Demo sessions are left out on both sides: every demo account gets the same ones.
create index session_events_fingerprint_idx on public.session_events (fingerprint);
create function public.find_similar_session(p_session uuid, p_fingerprints text[]) returns table (same_person boolean, matched text[])
language sql stable set search_path = '' as $$
  with me as (
    select s.id, s.candidate_id, coalesce((select min(c.created_at) from public.session_consents c where c.session_id = s.id and c.granted), now()) as first_read
    from public.candidate_sessions s where s.id = p_session and not s.is_demo)
  select o.candidate_id = me.candidate_id, array_agg(distinct e.fingerprint)
  from me
  join public.candidate_sessions o on o.id <> me.id and not o.is_demo
  join public.session_events e on e.session_id = o.id and e.fingerprint = any (p_fingerprints)
  -- The first permission decides which session came first. Reading a session again does not make it newer.
  where (select min(c.created_at) from public.session_consents c where c.session_id = o.id and c.granted) < me.first_read
  group by o.id, o.candidate_id, me.candidate_id
  order by count(distinct e.fingerprint) desc limit 1
$$;

-- The result and the paused run belong together: both are stored, or neither.
create function public.store_run(p_actor uuid, p_session uuid, p_result jsonb, p_waiting text, p_wanted jsonb, p_state jsonb, p_revision int) returns void
language plpgsql set search_path = '' as $$
begin
  perform public.store_workflow_result(p_actor, p_session, p_result);
  perform public.save_workflow_thread(p_session, p_waiting, p_wanted, p_state, p_revision);
end $$;

-- A second look that fails leaves the results of the first one in place.
create or replace function public.fail_session(p_actor uuid, p_session uuid) returns void language sql set search_path = '' as $$
  update public.candidate_sessions set status = (case when processed_at is null then 'failed' else 'processed' end)::public.session_status
    where id = p_session and candidate_id = p_actor and status = 'processing';
$$;

revoke all on function public.store_run(uuid, uuid, jsonb, text, jsonb, jsonb, int) from public, anon, authenticated;
grant execute on function public.store_run(uuid, uuid, jsonb, text, jsonb, jsonb, int) to service_role;
revoke all on function public.save_workflow_thread(uuid, text, jsonb, jsonb, int) from public, anon, authenticated;
revoke all on function public.find_similar_session(uuid, text[]) from public, anon, authenticated;
grant execute on function public.save_workflow_thread(uuid, text, jsonb, jsonb, int) to service_role;
grant execute on function public.find_similar_session(uuid, text[]) to service_role;

create or replace function public.store_workflow_result(p_actor uuid, p_session uuid, p_result jsonb) returns void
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

  -- Events that this run did not read, or that the source now reports differently, go.
  -- They stay if a current claim or a review still depends on them.
  delete from public.session_events ev where ev.session_id = p_session
    and not exists (select 1 from jsonb_array_elements(p_result -> 'events') x where x ->> 'eventId' = ev.external_event_id
                    and x ->> 'fingerprint' = ev.fingerprint and (x ->> 'occurredAt')::timestamptz = ev.occurred_at)
    and not exists (select 1 from public.claim_evidence_links k join public.skill_claims sc on sc.id = k.claim_id
                    where k.event_id = ev.id and (sc.superseded_at is null or exists (select 1 from public.review_cases rc where rc.claim_id = sc.id)));

  for e in select * from jsonb_array_elements(p_result -> 'events') loop
    insert into public.session_events (session_id, external_event_id, seq, event_type, occurred_at, data, fingerprint)
    values (p_session, e ->> 'eventId', (e ->> 'seq')::int, (e ->> 'type')::public.event_type,
            (e ->> 'occurredAt')::timestamptz, e -> 'data', e ->> 'fingerprint')
    -- The position may change when more or fewer types were read. What the event says may not.
    on conflict (session_id, external_event_id) do update set seq = excluded.seq
      where public.session_events.fingerprint = excluded.fingerprint and public.session_events.occurred_at = excluded.occurred_at;
    if not found then
      perform public.fail('XS409', 'The source now reports something different for an event that an earlier claim uses. Nothing was changed.');
    end if;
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

-- "auto" uses Groq once the server has a key, and standard wording until then.
update public.system_settings set value = '{"provider": "auto", "model": null}' where key = 'ai' and value ->> 'provider' = 'template'
  -- An administrator who chose standard wording keeps it.
  and updated_by is null;
