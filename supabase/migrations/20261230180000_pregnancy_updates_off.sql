-- She can stop the week count, sizes and reminders without saying why. No reason or time is stored.
alter table pregnancies add column updates_off boolean not null default false;

-- So a partner's open app follows at once.
alter publication supabase_realtime add table pregnancies;
