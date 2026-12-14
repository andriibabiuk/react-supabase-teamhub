alter table public.teams enable row level security;
alter table public.profiles enable row level security;
alter table public.products enable row level security;

create or replace function public.get_my_team_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.team_id from public.profiles p where p.id = auth.uid();
$$;

revoke execute on function public.get_my_team_id() from public, anon;
grant execute on function public.get_my_team_id() to authenticated;

revoke all on public.teams, public.profiles, public.products from anon;
revoke references, trigger on public.teams, public.profiles, public.products from anon, authenticated;

revoke insert, update, delete, truncate on public.teams from authenticated;
grant select on public.teams to authenticated;

revoke insert, update, delete, truncate on public.profiles from authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;

revoke insert, update, delete, truncate on public.products from authenticated;
grant select on public.products to authenticated;
grant insert (team_id, created_by, title, description, image_path) on public.products to authenticated;
grant update (title, description, image_path, status) on public.products to authenticated;

create policy "teams_select_own"
  on public.teams for select
  to authenticated
  using (id = (select public.get_my_team_id()));

create policy "profiles_select_self_or_team"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or team_id = (select public.get_my_team_id())
  );

create policy "profiles_update_self"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "products_select_team"
  on public.products for select
  to authenticated
  using (team_id = (select public.get_my_team_id()));

create policy "products_insert_team"
  on public.products for insert
  to authenticated
  with check (
    team_id = (select public.get_my_team_id())
    and created_by = (select auth.uid())
  );

create policy "products_update_team"
  on public.products for update
  to authenticated
  using (team_id = (select public.get_my_team_id()))
  with check (team_id = (select public.get_my_team_id()));

create or replace function public.prevent_team_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.team_id is not null and new.team_id is distinct from old.team_id then
    raise exception 'User already belongs to a team'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger profiles_prevent_team_change
  before update of team_id on public.profiles
  for each row execute function public.prevent_team_change();

revoke execute on function public.prevent_team_change() from public, anon, authenticated;

create or replace function public.create_team(p_name text)
returns public.teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  current_team uuid;
  team_name text := btrim(coalesce(p_name, ''));
  new_team public.teams;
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

  if char_length(team_name) not between 1 and 100 then
    raise exception 'Team name must be between 1 and 100 characters'
      using errcode = '22023';
  end if;

  insert into public.teams (name, created_by)
  values (team_name, uid)
  returning * into new_team;

  update public.profiles set team_id = new_team.id where id = uid;

  return new_team;
end;
$$;

create or replace function public.join_team(p_invite_code text)
returns public.teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  current_team uuid;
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

  if code ~ '^[A-HJ-NP-Z2-9]{8}$' then
    select * into target from public.teams t where t.invite_code = code;
  end if;

  if target.id is null then
    raise exception 'Invalid invite code' using errcode = 'P0001';
  end if;

  update public.profiles set team_id = target.id where id = uid;

  return target;
end;
$$;

revoke execute on function public.create_team(text) from public, anon;
revoke execute on function public.join_team(text) from public, anon;
grant execute on function public.create_team(text) to authenticated;
grant execute on function public.join_team(text) to authenticated;
