insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000',
  u.id,
  'authenticated',
  'authenticated',
  u.email,
  extensions.crypt('password123', extensions.gen_salt('bf')),
  now(),
  '{"provider": "email", "providers": ["email"]}'::jsonb,
  jsonb_build_object('full_name', u.full_name),
  now(),
  now(),
  '', '', '', '',
  '', '', '', ''
from (values
  ('11111111-1111-1111-1111-111111111111'::uuid, 'alice@alpha.test', 'Alice Alpha'),
  ('22222222-2222-2222-2222-222222222222'::uuid, 'adam@alpha.test',  'Adam Alpha'),
  ('33333333-3333-3333-3333-333333333333'::uuid, 'bella@beta.test',  'Bella Beta'),
  ('44444444-4444-4444-4444-444444444444'::uuid, 'ben@beta.test',    'Ben Beta')
) as u (id, email, full_name);

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data,
  last_sign_in_at, created_at, updated_at
)
select
  gen_random_uuid(),
  u.id,
  u.id::text,
  'email',
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  now(),
  now(),
  now()
from auth.users u
where u.id in (
  '11111111-1111-1111-1111-111111111111',
  '22222222-2222-2222-2222-222222222222',
  '33333333-3333-3333-3333-333333333333',
  '44444444-4444-4444-4444-444444444444'
);

insert into public.teams (id, name, invite_code, created_by) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Team Alpha', 'ALPHA234', '11111111-1111-1111-1111-111111111111'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'Team Beta',  'BETA2345', '33333333-3333-3333-3333-333333333333');

update public.profiles set team_id = 'aaaaaaaa-0000-0000-0000-000000000001'
where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');

update public.profiles set team_id = 'bbbbbbbb-0000-0000-0000-000000000002'
where id in ('33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444');

insert into public.products (id, team_id, created_by, title, description, status, created_at, deleted_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Ergonomic Chair', 'Adjustable office chair with lumbar support', 'draft', now() - interval '3 days', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   'Standing Desk', 'Electric height-adjustable desk', 'draft', now() - interval '2 days', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Mechanical Keyboard', 'Hot-swappable switches, aluminium case', 'active', now() - interval '10 days', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   'Old Monitor Arm', 'Discontinued model', 'deleted', now() - interval '30 days', now() - interval '20 days'),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Desk Lamp', 'Warm LED lamp, recently removed', 'deleted', now() - interval '5 days', now() - interval '1 day'),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333',
   'Coffee Grinder', 'Burr grinder with 40 settings', 'draft', now() - interval '1 day', null),
  ('b0000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444',
   'Espresso Machine', 'Dual boiler espresso machine', 'active', now() - interval '7 days', null),
  ('b0000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333',
   'Milk Frother', 'Handheld frother', 'active', now() - interval '6 days', null),
  ('b0000000-0000-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444',
   'French Press', 'Replaced by espresso machine', 'deleted', now() - interval '25 days', now() - interval '15 days');

select vault.create_secret('http://host.docker.internal:54321', 'project_url');
select vault.create_secret('local-dev-cron-secret', 'purge_cron_secret');

grant insert on public.products to service_role;
