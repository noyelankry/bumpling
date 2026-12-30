-- The weight and blood pressure log is gone from the app. Stops without changing anything if a reading exists.
do $$
begin
  lock table health_logs in access exclusive mode;
  if exists (select 1 from health_logs) then
    raise exception 'health_logs still has rows; nothing was removed';
  end if;
  drop table health_logs;
end $$;
