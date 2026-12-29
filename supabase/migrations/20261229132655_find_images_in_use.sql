create or replace function public.find_images_in_use(p_paths text[], p_cutoff timestamptz)
returns setof text
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct p.image_path
  from public.products p
  where p.image_path = any (p_paths)
    and (p.status <> 'deleted' or p.deleted_at >= p_cutoff);
$$;

revoke execute on function public.find_images_in_use(text[], timestamptz) from public, anon, authenticated;
grant execute on function public.find_images_in_use(text[], timestamptz) to service_role;
