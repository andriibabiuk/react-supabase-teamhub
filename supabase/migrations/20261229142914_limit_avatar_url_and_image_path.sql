revoke update (avatar_url) on public.profiles from authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  avatar text := coalesce(nullif(meta ->> 'avatar_url', ''), nullif(meta ->> 'picture', ''));
begin
  if new.raw_app_meta_data ->> 'provider' is distinct from 'google'
     or char_length(avatar) > 2048
     or avatar !~ '^https://\S+$' then
    avatar := null;
  end if;

  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    left(coalesce(nullif(btrim(meta ->> 'full_name'), ''), nullif(btrim(meta ->> 'name'), '')), 200),
    avatar
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

update public.profiles
set avatar_url = null
where char_length(avatar_url) > 2048 or avatar_url !~ '^https://\S+$';

alter table public.profiles
  add constraint profiles_avatar_url_check
  check (avatar_url is null or (char_length(avatar_url) <= 2048 and avatar_url ~ '^https://\S+$'));

do $$
begin
  alter table public.products disable trigger products_enforce_rules;

  update public.products
  set image_path = null
  where char_length(image_path) > 500;

  alter table public.products enable trigger products_enforce_rules;
end;
$$;

alter table public.products
  add constraint products_image_path_length_check
  check (image_path is null or char_length(image_path) <= 500);
