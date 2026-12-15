create or replace function public.my_team_presence_topic()
returns text
language sql
stable
set search_path = ''
as $$
  select 'team:' || public.get_my_team_id()::text || ':presence';
$$;

revoke execute on function public.my_team_presence_topic() from public, anon;
grant execute on function public.my_team_presence_topic() to authenticated;

create policy "team_presence_receive"
  on realtime.messages for select
  to authenticated
  using (
    realtime.messages.extension = 'presence'
    and (select realtime.topic()) = (select public.my_team_presence_topic())
  );

create policy "team_presence_track"
  on realtime.messages for insert
  to authenticated
  with check (
    realtime.messages.extension = 'presence'
    and (select realtime.topic()) = (select public.my_team_presence_topic())
  );
