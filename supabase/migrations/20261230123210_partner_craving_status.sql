-- Only she decides when a craving is done or back. Her partner can say it's on the way, or take that back.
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
      and (user_id = auth.uid()
        or (shared_with_partner and not done and new_status <> 'done' and is_accepted_partner_of_user(user_id)));

  if not found then
    raise exception 'craving_not_found';
  end if;
end;
$$;
