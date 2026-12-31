-- Where the app broke, never who it happened to. Read in the Supabase dashboard only.
create table crash_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  error_name text not null,
  error_message text not null,
  error_stack text not null,
  app_version text not null,
  phone_system text not null
);
alter table crash_reports enable row level security;
revoke all on crash_reports from anon, authenticated;

create function report_crash(error_name text, error_message text, error_stack text, app_version text, phone_system text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  delete from crash_reports where created_at < now() - interval '90 days';
  -- Anyone can call this, so a flood of reports must not fill the database.
  if (select count(*) from crash_reports where created_at > now() - interval '1 day') >= 200 then return; end if;
  insert into crash_reports (error_name, error_message, error_stack, app_version, phone_system) values (
    left(coalesce($1, ''), 60), left(coalesce($2, ''), 300), left(coalesce($3, ''), 3000), left(coalesce($4, ''), 60), left(coalesce($5, ''), 60));
end;
$$;
revoke all on function report_crash(text, text, text, text, text) from public;
grant execute on function report_crash(text, text, text, text, text) to anon, authenticated;
