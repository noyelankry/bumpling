-- What's packed in the hospital bag. Only changes are stored: the suggested items and their texts are in the app.
-- `list` leaves room for the baby shopping list.
create table checklist_items (
  pregnancy_id uuid not null references pregnancies(id) on delete cascade,
  list text not null check (list in ('bag')),
  id text not null check (char_length(id) between 1 and 64),
  user_id uuid not null references auth.users(id) on delete cascade,
  section text not null check (char_length(section) between 1 and 32),
  title text check (char_length(title) between 1 and 200),
  status text not null default 'todo' check (status in ('todo', 'packed', 'hidden')),
  updated_at timestamptz not null default now(),
  primary key (pregnancy_id, list, id)
);

create index checklist_items_user_id_idx on checklist_items (user_id);

-- `user_id` is always the pregnancy's owner, whoever made the change, so "Download my data" finds her rows.
create function stamp_checklist_item() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  new.user_id := (select user_id from pregnancies where id = new.pregnancy_id);
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function stamp_checklist_item() from public, anon, authenticated;

create trigger checklist_items_stamp before insert or update on checklist_items
  for each row execute function stamp_checklist_item();

alter table checklist_items enable row level security;

-- The one list they both change: packing is often the partner's job.
create policy "checklist_items: owner and partner" on checklist_items for all
  using (is_pregnancy_owner(pregnancy_id) or is_accepted_pregnancy_member(pregnancy_id))
  with check (is_pregnancy_owner(pregnancy_id) or is_accepted_pregnancy_member(pregnancy_id));

revoke all on checklist_items from anon;
grant select, insert, update, delete on checklist_items to authenticated;

alter publication supabase_realtime add table checklist_items;

-- As before, and now clears this table too.
create or replace function delete_previous_pregnancy(target uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not is_pregnancy_owner(target) or target = my_current_pregnancy() then
    raise exception 'not_a_previous_pregnancy';
  end if;

  if not exists (select 1 from pregnancy_members where pregnancy_id = target and role = 'partner' and accepted_at is not null) then
    delete from pregnancies where id = target;
    return;
  end if;

  -- Removing the row would send her partner's phone to a "waiting" page, which would say something is new.
  delete from brain_dump_entries where pregnancy_id = target;
  delete from care_items where pregnancy_id = target;
  delete from birth_preferences where pregnancy_id = target;
  delete from checklist_items where pregnancy_id = target;
  delete from contraction_shares where pregnancy_id = target;
  delete from pregnancy_invites where pregnancy_id = target;
  update pregnancies set updates_off = true, lmp_date = created_at::date where id = target;
  insert into emptied_pregnancies values (target) on conflict do nothing;
end;
$$;
