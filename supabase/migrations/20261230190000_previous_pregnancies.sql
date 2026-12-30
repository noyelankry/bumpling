-- Any number of pregnancies per account. The newest is the current one; older ones are read only through the functions below.
-- Nothing a partner can read says that a newer pregnancy exists, so there is no "current" or "ended" column.

create function my_current_pregnancy() returns uuid
language sql security definer set search_path = public stable
as $$
  select id from pregnancies where user_id = auth.uid() order by created_at desc, id desc limit 1;
$$;

-- Takes the row's own values, so a pregnancy being inserted counts as the newest.
create function have_newer_pregnancy(than_created_at timestamptz, than_id uuid) returns boolean
language sql security definer set search_path = public stable
as $$
  select exists (select 1 from pregnancies where user_id = auth.uid() and (created_at, id) > (than_created_at, than_id));
$$;

-- Older app versions expect to see exactly one pregnancy.
drop policy "pregnancies: owner select" on pregnancies;
create policy "pregnancies: owner select" on pregnancies for select
  using (auth.uid() = user_id and not have_newer_pregnancy(created_at, id));
drop policy "pregnancies: owner update" on pregnancies;
create policy "pregnancies: owner update" on pregnancies for update
  using (auth.uid() = user_id and not have_newer_pregnancy(created_at, id));
drop policy "pregnancies: owner delete" on pregnancies;
create policy "pregnancies: owner delete" on pregnancies for delete
  using (auth.uid() = user_id and not have_newer_pregnancy(created_at, id));

-- Another one is only added by start_new_pregnancy().
drop policy "pregnancies: owner insert" on pregnancies;
create policy "pregnancies: owner insert" on pregnancies for insert
  with check (auth.uid() = user_id and my_current_pregnancy() is null);

-- Notes and cravings belong to a pregnancy.
alter table brain_dump_entries add column pregnancy_id uuid references pregnancies(id) on delete cascade;
update brain_dump_entries e set pregnancy_id =
  (select p.id from pregnancies p where p.user_id = e.user_id order by p.created_at desc, p.id desc limit 1);
create index brain_dump_entries_pregnancy_id_idx on brain_dump_entries (pregnancy_id);

-- Always the current one, whatever the app sends; older versions send nothing.
create function set_entry_pregnancy() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.pregnancy_id is not null then
    new.pregnancy_id := old.pregnancy_id;
  else
    new.pregnancy_id := (select id from pregnancies where user_id = new.user_id order by created_at desc, id desc limit 1);
  end if;
  return new;
end;
$$;
create trigger brain_dump_entries_pregnancy before insert or update on brain_dump_entries
  for each row execute function set_entry_pregnancy();

-- Notes written before the first pregnancy was saved join it.
create function adopt_entries() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update brain_dump_entries set pregnancy_id = new.id where user_id = new.user_id and pregnancy_id is null;
  return null;
end;
$$;
create trigger pregnancies_adopt_entries after insert on pregnancies
  for each row execute function adopt_entries();

drop policy "brain_dump_entries: owner select" on brain_dump_entries;
create policy "brain_dump_entries: owner select" on brain_dump_entries for select
  using (auth.uid() = user_id and pregnancy_id is not distinct from (select my_current_pregnancy()));
drop policy "brain_dump_entries: owner update" on brain_dump_entries;
create policy "brain_dump_entries: owner update" on brain_dump_entries for update
  using (auth.uid() = user_id and pregnancy_id is not distinct from (select my_current_pregnancy()));
drop policy "brain_dump_entries: owner delete" on brain_dump_entries;
create policy "brain_dump_entries: owner delete" on brain_dump_entries for delete
  using (auth.uid() = user_id and pregnancy_id is not distinct from (select my_current_pregnancy()));

-- A partner's access is to one pregnancy, not to the account.
drop policy "brain_dump_entries: accepted partner select shared" on brain_dump_entries;
create policy "brain_dump_entries: accepted partner select shared" on brain_dump_entries for select
  using (shared_with_partner and is_accepted_pregnancy_member(pregnancy_id));

drop policy "note-photos: partner select shared" on storage.objects;
create policy "note-photos: partner select shared" on storage.objects for select to authenticated
  using (bucket_id = 'note-photos' and exists (
    select 1 from public.brain_dump_entries e
    where e.shared_with_partner
      and public.is_accepted_pregnancy_member(e.pregnancy_id)
      and e.user_id::text = (storage.foldername(objects.name))[1]
      and e.id::text = split_part(storage.filename(objects.name), '_', 1)
  ));

create or replace function set_craving_status(entry_id uuid, new_status text) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if new_status is null or new_status not in ('waiting', 'on_the_way', 'done') then
    raise exception 'invalid_status';
  end if;

  update brain_dump_entries
    set on_the_way = (new_status = 'on_the_way'), done = (new_status = 'done')
    where id = entry_id
      and kind = 'craving'
      and ((user_id = auth.uid() and pregnancy_id is not distinct from my_current_pregnancy())
        or (user_id <> auth.uid() and shared_with_partner and not done and new_status <> 'done' and is_accepted_pregnancy_member(pregnancy_id)));

  if not found then
    raise exception 'craving_not_found';
  end if;
end;
$$;

-- A code never opens a previous pregnancy.
drop policy "pregnancy_invites: owner insert" on pregnancy_invites;
create policy "pregnancy_invites: owner insert" on pregnancy_invites for insert
  with check (auth.uid() = created_by and pregnancy_id = my_current_pregnancy());

-- Pregnancies she deleted while a partner was still linked to them: emptied, and removed once the link moves. No one can read this list.
create table emptied_pregnancies (pregnancy_id uuid primary key references pregnancies(id) on delete cascade);
alter table emptied_pregnancies enable row level security;
revoke all on emptied_pregnancies from public, anon, authenticated;

-- Internal: leaves this partner, or every partner when null, linked to `keep` only.
create function unlink_older(owner_id uuid, keep uuid, partner uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  delete from pregnancy_members m using pregnancies p
    where p.id = m.pregnancy_id and p.user_id = owner_id and p.id is distinct from keep
      and m.role = 'partner' and (partner is null or m.user_id = partner);
  delete from pregnancies p using emptied_pregnancies e
    where e.pregnancy_id = p.id and p.user_id = owner_id
      and not exists (select 1 from pregnancy_members m where m.pregnancy_id = p.id and m.role = 'partner');
end;
$$;

create or replace function redeem_pregnancy_invite(invite_code text) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  invite pregnancy_invites%rowtype;
  owner_id uuid;
begin
  select * into invite from pregnancy_invites
    where code = upper(invite_code) and redeemed_at is null and expires_at > now();

  if invite.id is null then
    raise exception 'invalid_or_expired_code';
  end if;

  select user_id into owner_id from pregnancies where id = invite.pregnancy_id;

  insert into pregnancy_members (pregnancy_id, user_id, role, invited_at, accepted_at)
    values (invite.pregnancy_id, auth.uid(), 'partner', invite.created_at, now())
    on conflict (pregnancy_id, user_id) do update set accepted_at = now();
  perform unlink_older(owner_id, invite.pregnancy_id, auth.uid());

  update pregnancy_invites set redeemed_at = now(), redeemed_by = auth.uid() where id = invite.id;

  return invite.pregnancy_id;
end;
$$;

-- Moves her partner to the current pregnancy, and away from the older ones, in one step.
create function share_current_pregnancy() returns void
language plpgsql security definer set search_path = public
as $$
declare
  current_id uuid := my_current_pregnancy();
begin
  if current_id is null then
    raise exception 'no_pregnancy';
  end if;
  insert into pregnancy_members (pregnancy_id, user_id, role, accepted_at)
    select distinct current_id, m.user_id, 'partner', now()
    from pregnancy_members m join pregnancies p on p.id = m.pregnancy_id
    where p.user_id = auth.uid() and p.id <> current_id and m.role = 'partner' and m.accepted_at is not null
    on conflict (pregnancy_id, user_id) do nothing;
  perform unlink_older(auth.uid(), current_id, null);
end;
$$;

-- `previous_id` is the pregnancy she started from, so trying again after a lost answer doesn't add a second one.
create function start_new_pregnancy(previous_id uuid, new_lmp date, share boolean) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  latest pregnancies%rowtype;
  new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  select * into latest from pregnancies where user_id = auth.uid() order by created_at desc, id desc limit 1;
  if latest.id is null or new_lmp is null or not is_pregnancy_owner(previous_id) then
    raise exception 'no_pregnancy';
  end if;

  if latest.id = previous_id then
    -- Later than the last one even if a clock was off.
    insert into pregnancies (user_id, lmp_date, created_at)
      values (auth.uid(), new_lmp, greatest(now(), latest.created_at + interval '1 millisecond'))
      returning id into new_id;
    delete from pregnancy_invites where pregnancy_id = previous_id and redeemed_at is null;
    update contraction_shares set sharing = false, contractions = '[]', reached = false where pregnancy_id = previous_id and sharing;
  else
    new_id := latest.id;
    update pregnancies set lmp_date = new_lmp where id = new_id and not catchup_done;
  end if;

  if share then
    perform share_current_pregnancy();
  end if;
  return new_id;
end;
$$;

-- Takes a partner off all her pregnancies, and drops codes nobody used.
create function remove_partner() returns void
language plpgsql security definer set search_path = public
as $$
begin
  delete from pregnancy_invites i using pregnancies p
    where p.id = i.pregnancy_id and p.user_id = auth.uid() and i.redeemed_at is null;
  perform unlink_older(auth.uid(), null, null);
end;
$$;

create function previous_pregnancies()
returns table (id uuid, lmp_date date, partner_can_see boolean, notes integer, cravings integer, appointments integer, has_preferences boolean)
language sql security definer set search_path = public stable
as $$
  select p.id, p.lmp_date,
    exists (select 1 from pregnancy_members m where m.pregnancy_id = p.id and m.role = 'partner' and m.accepted_at is not null),
    (select count(*)::int from brain_dump_entries e where e.pregnancy_id = p.id and e.kind <> 'craving'),
    (select count(*)::int from brain_dump_entries e where e.pregnancy_id = p.id and e.kind = 'craving'),
    (select count(*)::int from care_items c where c.pregnancy_id = p.id and (c.scheduled_at is not null or c.visit_notes is not null)),
    exists (select 1 from birth_preferences b where b.pregnancy_id = p.id and (b.answers <> '{}' or b.support_contacts <> '[]'))
  from pregnancies p
  where p.user_id = auth.uid() and p.id <> my_current_pregnancy()
    and not exists (select 1 from emptied_pregnancies x where x.pregnancy_id = p.id)
  order by p.created_at desc, p.id desc;
$$;

create function previous_entries(of_pregnancy uuid) returns setof brain_dump_entries
language sql security definer set search_path = public stable
as $$
  select * from brain_dump_entries where pregnancy_id = of_pregnancy and user_id = auth.uid() order by created_at desc;
$$;

-- For "Download my data"; the other tables already return every pregnancy.
create function export_previous_pregnancies() returns jsonb
language sql security definer set search_path = public stable
as $$
  select jsonb_build_object(
    'pregnancies', coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at desc) from pregnancies p
      where p.user_id = auth.uid() and p.id <> my_current_pregnancy()
        and not exists (select 1 from emptied_pregnancies x where x.pregnancy_id = p.id)), '[]'),
    'brain_dump_entries', coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at desc) from brain_dump_entries e
      where e.user_id = auth.uid() and e.pregnancy_id <> my_current_pregnancy()), '[]'),
    'craving_events', coalesce((select jsonb_agg(to_jsonb(v) order by v.id) from craving_events v join brain_dump_entries e on e.id = v.entry_id
      where e.user_id = auth.uid() and e.pregnancy_id <> my_current_pregnancy()), '[]'));
$$;

create function delete_previous_pregnancy(target uuid) returns void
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
  delete from contraction_shares where pregnancy_id = target;
  delete from pregnancy_invites where pregnancy_id = target;
  update pregnancies set updates_off = true, lmp_date = created_at::date where id = target;
  insert into emptied_pregnancies values (target) on conflict do nothing;
end;
$$;

-- Live updates skip access checks for deletions, so they are no longer sent. Screens also refresh by themselves.
alter publication supabase_realtime set (publish = 'insert, update');

revoke all on function set_entry_pregnancy(), adopt_entries(), unlink_older(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function my_current_pregnancy(), have_newer_pregnancy(timestamptz, uuid), share_current_pregnancy(),
  start_new_pregnancy(uuid, date, boolean), remove_partner(), previous_pregnancies(), previous_entries(uuid),
  export_previous_pregnancies(), delete_previous_pregnancy(uuid) from public, anon;
grant execute on function my_current_pregnancy(), have_newer_pregnancy(timestamptz, uuid), share_current_pregnancy(),
  start_new_pregnancy(uuid, date, boolean), remove_partner(), previous_pregnancies(), previous_entries(uuid),
  export_previous_pregnancies(), delete_previous_pregnancy(uuid) to authenticated;
