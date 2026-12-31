-- Longer invite codes, so they can't be guessed. Codes already sent keep working until they expire.
alter table pregnancy_invites alter column code set default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

create or replace function redeem_pregnancy_invite(invite_code text) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  invite pregnancy_invites%rowtype;
  owner_id uuid;
begin
  -- Locked, so two people can't use the same code at the same moment.
  select * into invite from pregnancy_invites
    where code = upper(invite_code) and redeemed_at is null and expires_at > now()
    for update;
  select user_id into owner_id from pregnancies where id = invite.pregnancy_id;

  if invite.id is null or owner_id = auth.uid() then
    raise exception 'invalid_or_expired_code';
  end if;

  insert into pregnancy_members (pregnancy_id, user_id, role, invited_at, accepted_at)
    values (invite.pregnancy_id, auth.uid(), 'partner', invite.created_at, now())
    on conflict (pregnancy_id, user_id) do update set accepted_at = now();
  perform unlink_older(owner_id, invite.pregnancy_id, auth.uid());

  update pregnancy_invites set redeemed_at = now(), redeemed_by = auth.uid() where id = invite.id;

  return invite.pregnancy_id;
end;
$$;

-- An owner can remove a partner but not add one: joining takes the partner's own code.
drop policy "pregnancy_members: owner manages" on pregnancy_members;
create policy "pregnancy_members: owner removes" on pregnancy_members for delete
  using (is_pregnancy_owner(pregnancy_id));

-- The app sends small JPEGs only.
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'] where id = 'avatars';

alter function public.handle_new_user() set search_path = public;

-- The app offers 43 weeks back. A deleted previous pregnancy is reset to the day it was created.
create function check_lmp_date() returns trigger
language plpgsql set search_path = public
as $$
begin
  if new.lmp_date > current_date + 1 or (new.lmp_date < current_date - 330 and new.lmp_date <> new.created_at::date) then
    raise exception 'invalid_lmp_date';
  end if;
  return new;
end;
$$;
revoke all on function check_lmp_date() from public, anon, authenticated;
create trigger pregnancies_check_lmp before insert or update of lmp_date on pregnancies
  for each row execute function check_lmp_date();
