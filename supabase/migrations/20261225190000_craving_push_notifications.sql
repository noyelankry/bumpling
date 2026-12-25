create table push_tokens (
  token text primary key check (token like 'ExponentPushToken[%' or token like 'ExpoPushToken[%'),
  user_id uuid not null references auth.users(id) on delete cascade,
  language text not null default 'en' check (language in ('en', 'he')),
  updated_at timestamptz not null default now()
);

create index push_tokens_user_id_idx on push_tokens (user_id);

alter table push_tokens enable row level security;

create policy "push_tokens: owner select" on push_tokens for select using (auth.uid() = user_id);
create policy "push_tokens: owner delete" on push_tokens for delete using (auth.uid() = user_id);

grant select, delete on push_tokens to authenticated;
grant select, insert, update, delete on push_tokens to service_role;

-- Security definer so a shared phone's token can move to whoever signed in last.
create or replace function register_push_token(push_token text, push_language text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  insert into push_tokens (token, user_id, language)
    values (push_token, auth.uid(), push_language)
    on conflict (token) do update
      set user_id = excluded.user_id, language = excluded.language, updated_at = now();
end;
$$;

revoke all on function register_push_token(text, text) from public;
revoke execute on function register_push_token(text, text) from anon;
grant execute on function register_push_token(text, text) to authenticated;

-- Set once by the notify-craving function, so a craving is never announced twice.
alter table brain_dump_entries add column partner_notified_at timestamptz;
