-- Writing needs the pregnancy to be hers, not only the row: a partner knows its id.
-- Stops here if someone already wrote into another person's pregnancy, so those rows get looked at first.
do $$
begin
  if exists (select 1 from care_items c join pregnancies p on p.id = c.pregnancy_id where p.user_id <> c.user_id)
    or exists (select 1 from birth_preferences b join pregnancies p on p.id = b.pregnancy_id where p.user_id <> b.user_id) then
    raise exception 'rows_in_someone_elses_pregnancy';
  end if;
end;
$$;

alter policy "care_items: owner insert" on care_items
  with check (auth.uid() = user_id and is_pregnancy_owner(pregnancy_id));
alter policy "care_items: owner update" on care_items
  with check (auth.uid() = user_id and is_pregnancy_owner(pregnancy_id));
alter policy "birth_preferences: owner insert" on birth_preferences
  with check (auth.uid() = user_id and is_pregnancy_owner(pregnancy_id));
alter policy "birth_preferences: owner update" on birth_preferences
  with check (auth.uid() = user_id and is_pregnancy_owner(pregnancy_id));
