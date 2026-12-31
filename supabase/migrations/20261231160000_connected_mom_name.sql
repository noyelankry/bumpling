-- The only thing the app shows a partner from her profile. Once every phone uses it, partners no longer need to read the profile itself.
create function connected_mom_name() returns text
language sql security definer set search_path = public stable
as $$
  select coalesce(nullif(o.full_name, ''), '@' || nullif(o.username, ''))
  from pregnancy_members m
  join pregnancies p on p.id = m.pregnancy_id
  join profiles o on o.id = p.user_id
  where m.user_id = auth.uid() and m.role = 'partner' and m.accepted_at is not null
  limit 1;
$$;
revoke all on function connected_mom_name() from public, anon;
grant execute on function connected_mom_name() to authenticated;
