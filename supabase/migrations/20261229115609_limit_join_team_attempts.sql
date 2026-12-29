create table public.team_join_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index team_join_attempts_user_id_idx on public.team_join_attempts (user_id);

alter table public.team_join_attempts enable row level security;

revoke all on public.team_join_attempts from anon, authenticated;

create or replace function public.join_team(p_invite_code text)
returns public.teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_attempts constant integer := 5;
  attempt_window constant interval := interval '15 minutes';
  uid uuid := auth.uid();
  current_team uuid;
  failed_attempts integer;
  oldest_attempt timestamptz;
  wait_minutes integer;
  code text := upper(btrim(coalesce(p_invite_code, '')));
  target public.teams;
begin
  if uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select p.team_id into current_team
  from public.profiles p
  where p.id = uid
  for update;

  if not found then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;

  if current_team is not null then
    raise exception 'User already belongs to a team' using errcode = 'P0001';
  end if;

  delete from public.team_join_attempts a
  where a.user_id = uid and a.attempted_at <= now() - attempt_window;

  select count(*), min(a.attempted_at) into failed_attempts, oldest_attempt
  from public.team_join_attempts a
  where a.user_id = uid;

  if failed_attempts >= max_attempts then
    wait_minutes := greatest(1, ceil(extract(epoch from oldest_attempt + attempt_window - now()) / 60));
    raise exception 'Too many failed attempts. Try again in % %.',
      wait_minutes, case when wait_minutes = 1 then 'minute' else 'minutes' end
      using errcode = 'PT429';
  end if;

  if code ~ '^[A-HJ-NP-Z2-9]{8}$' then
    select * into target from public.teams t where t.invite_code = code;
  end if;

  if target.id is null then
    insert into public.team_join_attempts (user_id) values (uid);
    return null;
  end if;

  update public.profiles set team_id = target.id where id = uid;

  delete from public.team_join_attempts a where a.user_id = uid;

  return target;
end;
$$;
