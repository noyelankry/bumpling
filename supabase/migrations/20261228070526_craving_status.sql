-- "Done" already lives in `done`; this adds the step before it.
alter table brain_dump_entries add column on_the_way boolean not null default false;

-- Partners can't update entries directly, so this lets them change a craving's status and nothing else.
create or replace function set_craving_status(entry_id uuid, new_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if new_status is null or new_status not in ('waiting', 'on_the_way', 'done') then
    raise exception 'invalid_status';
  end if;

  update brain_dump_entries
    set on_the_way = (new_status = 'on_the_way'), done = (new_status = 'done')
    where id = entry_id
      and kind = 'craving'
      and (user_id = auth.uid() or (shared_with_partner and is_accepted_partner_of_user(user_id)));

  if not found then
    raise exception 'craving_not_found';
  end if;
end;
$$;

revoke all on function set_craving_status(uuid, text) from public;
revoke execute on function set_craving_status(uuid, text) from anon;
grant execute on function set_craving_status(uuid, text) to authenticated;
