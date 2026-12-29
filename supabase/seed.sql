-- Demo employers. Every row is synthetic and marked is_demo.
-- Accounts, sessions and signed cards need passwords and a signing key, so
-- `npm run seed:demo` creates those through the application's own services.
insert into public.employer_organisations (id, name, website, industry, description, status, is_demo) values
  ('0a000000-0000-4000-8000-00000000000a', 'Northwind Systems (Demo)', 'https://example.com', 'Software', 'Synthetic employer A for demonstrations.', 'verified', true),
  ('0b000000-0000-4000-8000-00000000000b', 'Bluepeak Labs (Demo)', 'https://example.org', 'Fintech', 'Synthetic employer B for demonstrations.', 'verified', true)
on conflict (id) do nothing;
