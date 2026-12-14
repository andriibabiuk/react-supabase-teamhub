create or replace function public.enforce_product_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if current_user not in ('postgres', 'service_role') then
      if new.status <> 'draft' then
        raise exception 'New products must be created as draft'
          using errcode = 'P0001';
      end if;
      new.created_at := now();
      new.deleted_at := null;
    elsif new.status = 'deleted' then
      new.deleted_at := coalesce(new.deleted_at, now());
    else
      new.deleted_at := null;
    end if;
    return new;
  end if;

  if pg_trigger_depth() > 1
     and old.created_by is not null
     and new.created_by is null
     and (to_jsonb(new) - '{created_by,search_vector}'::text[])
       = (to_jsonb(old) - '{created_by,search_vector}'::text[]) then
    return new;
  end if;

  if new.id <> old.id
     or new.team_id <> old.team_id
     or new.created_by is distinct from old.created_by
     or new.created_at <> old.created_at then
    raise exception 'id, team_id, created_by and created_at cannot be changed'
      using errcode = 'P0001';
  end if;

  if old.status = 'deleted' then
    raise exception 'Deleted products cannot be modified'
      using errcode = 'P0001';
  end if;

  if old.status = 'active' then
    if new.status = 'draft' then
      raise exception 'Invalid status transition: active -> draft'
        using errcode = 'P0001';
    end if;

    if new.status = 'active'
       or new.title is distinct from old.title
       or new.description is distinct from old.description
       or new.image_path is distinct from old.image_path then
      raise exception 'Active products cannot be edited'
        using errcode = 'P0001';
    end if;
  end if;

  if new.status = 'deleted' then
    new.deleted_at := now();
  else
    new.deleted_at := null;
  end if;

  return new;
end;
$$;

create trigger products_enforce_rules
  before insert or update on public.products
  for each row execute function public.enforce_product_rules();

revoke execute on function public.enforce_product_rules() from public, anon, authenticated;
