-- Copy of the owner's current contractions, kept only while she shares them with this partner.
create table contraction_shares (
  pregnancy_id uuid primary key references pregnancies(id) on delete cascade,
  partner_id uuid not null references auth.users(id) on delete cascade,
  sharing boolean not null default true,
  contractions jsonb not null default '[]' check (jsonb_typeof(contractions) = 'array'),
  reached boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint nothing_kept_when_off check (sharing or (contractions = '[]' and not reached))
);

create index contraction_shares_partner_id_idx on contraction_shares (partner_id);

alter table contraction_shares enable row level security;

create policy "contraction_shares: owner all" on contraction_shares for all
  using (is_pregnancy_owner(pregnancy_id))
  with check (is_pregnancy_owner(pregnancy_id));

-- Tied to one person, so a partner linked later never inherits an earlier share.
create policy "contraction_shares: chosen partner select" on contraction_shares for select
  using (auth.uid() = partner_id and is_accepted_pregnancy_member(pregnancy_id));

revoke all on contraction_shares from anon;
grant select, insert, update, delete on contraction_shares to authenticated;

-- Server time, so "last update" doesn't depend on her phone's clock.
create function stamp_contraction_share() returns trigger
language plpgsql set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger contraction_shares_stamp before insert or update on contraction_shares
  for each row execute function stamp_contraction_share();

alter publication supabase_realtime add table contraction_shares;
