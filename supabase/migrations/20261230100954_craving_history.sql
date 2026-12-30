-- Each time a craving is marked done or asked for again, for a later recap. `by_partner` outlives a deleted partner account.
create table craving_events (
  id bigint generated always as identity primary key,
  entry_id uuid not null references brain_dump_entries(id) on delete cascade,
  event text not null check (event in ('done', 'again')),
  by_user uuid references auth.users(id) on delete set null,
  by_partner boolean not null,
  created_at timestamptz not null default now()
);

create index craving_events_entry_id_idx on craving_events (entry_id);
create index craving_events_by_user_idx on craving_events (by_user);

alter table craving_events enable row level security;

create policy "craving_events: owner select" on craving_events for select
  using (exists (select 1 from brain_dump_entries e where e.id = entry_id and e.user_id = auth.uid()));

-- Read-only for the app: rows are only written by the trigger below.
revoke all on craving_events from anon, authenticated;
grant select on craving_events to authenticated;

create function record_craving_event() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into craving_events (entry_id, event, by_user, by_partner)
    values (new.id, case when new.done then 'done' else 'again' end, auth.uid(), coalesce(auth.uid() <> new.user_id, false));
  return null;
end;
$$;

revoke all on function record_craving_event() from public, anon, authenticated;

create trigger brain_dump_entries_craving_event after update of done on brain_dump_entries
  for each row when (new.kind = 'craving' and old.done is distinct from new.done)
  execute function record_craving_event();
