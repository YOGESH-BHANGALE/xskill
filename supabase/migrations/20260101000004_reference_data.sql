-- Reference data the application needs in every environment. No demo content here.
insert into public.skill_categories (slug, name, name_mr, description) values
  ('debugging', 'Debugging', 'डीबगिंग', 'Finding the cause of a defect and showing that it is resolved.'),
  ('reliability', 'Reliability', 'विश्वासार्हता', 'Making software behave correctly when something around it fails.'),
  ('quality', 'Testing and quality', 'चाचणी आणि गुणवत्ता', 'Expressing expected behaviour as tests.'),
  ('reasoning', 'Problem solving', 'समस्या निराकरण', 'Investigating before changing.');

insert into public.skills (category_id, slug, name, name_mr, description)
select c.id, s.slug, s.name, s.name_mr, s.description from (values
  ('debugging', 'api-debugging', 'API Debugging', 'API डीबगिंग', 'Diagnosing and resolving defects in API behaviour.'),
  ('debugging', 'data-debugging', 'Data Debugging', 'डेटा डीबगिंग', 'Diagnosing and resolving defects in data handling.'),
  ('reliability', 'retry-handling', 'Retry Handling', 'रीट्राय हाताळणी', 'Making repeated requests safe and predictable.'),
  ('reliability', 'error-handling', 'Error Handling', 'त्रुटी हाताळणी', 'Handling failures explicitly.'),
  ('quality', 'testing', 'Testing', 'चाचणी', 'Writing or changing a test that captures expected behaviour.'),
  ('reasoning', 'problem-solving', 'Problem Solving', 'समस्या सोडवणे', 'Working from a symptom to a tested change.'),
  ('reasoning', 'logical-reasoning', 'Logical Reasoning', 'तार्किक विचार', 'Inspecting state to narrow down a cause.')
) as s (cat, slug, name, name_mr, description) join public.skill_categories c on c.slug = s.cat;

insert into public.session_sources (id, name, description, is_enabled, is_synthetic) values
  ('synthetic', 'Synthetic demo sessions', 'Invented sessions for demonstrations. Not real work by a real person.', true, true),
  ('rings', 'Rings', 'Adapter interface only. No live connection exists in this release.', false, false);

insert into public.system_settings (key, value) values
  ('ai', '{"provider": "template", "model": null}'),
  ('platform', '{"defaultCardExpiryDays": 365, "registrationOpen": true}');
