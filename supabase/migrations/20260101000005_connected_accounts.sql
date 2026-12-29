-- Accounts at other services that a candidate has proved they control.
-- Only the public login and ID are kept. No access token is requested or stored.
create table public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  provider text not null check (provider in ('github')),
  external_id text not null,
  login text not null,
  verified_at timestamptz not null default now(),
  unique (candidate_id, provider),
  unique (provider, external_id) -- one account cannot support two candidates
);
alter table public.connected_accounts enable row level security;
revoke all on public.connected_accounts from anon, authenticated;
grant select on public.connected_accounts to authenticated;
grant all on public.connected_accounts to service_role;
create policy read_own on public.connected_accounts for select to authenticated using (candidate_id = (select auth.uid()));

create function public.link_account(p_actor uuid, p_provider text, p_external text, p_login text) returns void
language plpgsql set search_path = '' as $$
begin
  perform public.require_role(p_actor, 'candidate');
  if exists (select 1 from public.connected_accounts where provider = p_provider and external_id = p_external and candidate_id <> p_actor) then
    perform public.fail('XS409', 'This account is already connected to a different Xskill profile.');
  end if;
  insert into public.connected_accounts (candidate_id, provider, external_id, login) values (p_actor, p_provider, p_external, p_login)
  on conflict (candidate_id, provider) do update set external_id = excluded.external_id, login = excluded.login, verified_at = now();
  perform public.audit(p_actor, 'account.connected', 'user', p_actor::text, jsonb_build_object('provider', p_provider));
end $$;

create function public.unlink_account(p_actor uuid, p_provider text) returns void language plpgsql set search_path = '' as $$
begin
  delete from public.connected_accounts where candidate_id = p_actor and provider = p_provider;
  if not found then perform public.fail('XS404', 'No connected account was found.'); end if;
  perform public.audit(p_actor, 'account.disconnected', 'user', p_actor::text, jsonb_build_object('provider', p_provider));
end $$;

revoke all on function public.link_account(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.unlink_account(uuid, text) from public, anon, authenticated;
grant execute on function public.link_account(uuid, text, text, text) to service_role;
grant execute on function public.unlink_account(uuid, text) to service_role;

insert into public.session_sources (id, name, description, is_enabled, is_synthetic) values
  ('github', 'GitHub', 'Public repositories you own, where an automated check failed and later passed.', true, false);
