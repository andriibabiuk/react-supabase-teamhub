create or replace function public.to_prefix_tsquery(p_search text)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select regexp_replace(
    websearch_to_tsquery('simple'::regconfig, p_search)::text,
    '(''(?:[^'']|'''')+'')',
    '\1:*',
    'g'
  );
$$;

revoke execute on function public.to_prefix_tsquery(text) from public, anon;
grant execute on function public.to_prefix_tsquery(text) to authenticated;
