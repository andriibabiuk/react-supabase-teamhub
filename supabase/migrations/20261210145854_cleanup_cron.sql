create extension if not exists pg_cron with schema pg_catalog;

create or replace function public.purge_deleted_products()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  removed integer;
begin
  delete from public.products
  where status = 'deleted'
    and deleted_at < now() - interval '14 days';

  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke execute on function public.purge_deleted_products() from public, anon, authenticated;

select cron.schedule(
  'purge-deleted-products',
  '0 3 * * *',
  $$select public.purge_deleted_products()$$
);
