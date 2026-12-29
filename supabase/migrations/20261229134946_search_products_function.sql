create or replace function public.search_products(p_search text)
returns setof public.products
language sql
stable
security invoker
set search_path = ''
as $$
  select p.*
  from public.products p
  where p.search_vector @@ (select public.to_prefix_tsquery(p_search)::tsquery);
$$;

revoke execute on function public.search_products(text) from public, anon;
grant execute on function public.search_products(text) to authenticated;
