alter table brain_dump_entries drop constraint brain_dump_entries_kind_check;
alter table brain_dump_entries add constraint brain_dump_entries_kind_check check (kind in ('thought', 'doctor', 'craving'));
