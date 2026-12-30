-- Opt-in private backup of brain dump photos. Files are `<user id>/<note id>_<time>.jpg`.
alter table profiles add column back_up_note_photos boolean not null default false;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('note-photos', 'note-photos', false, 10485760, array['image/jpeg']);

create policy "note-photos: owner all" on storage.objects for all to authenticated
  using (bucket_id = 'note-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'note-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- A partner can open a photo only while its note is shared with them.
create policy "note-photos: partner select shared" on storage.objects for select to authenticated
  using (bucket_id = 'note-photos' and exists (
    select 1 from public.brain_dump_entries e
    where e.shared_with_partner
      and public.is_accepted_partner_of_user(e.user_id)
      and e.user_id::text = (storage.foldername(objects.name))[1]
      and e.id::text = split_part(storage.filename(objects.name), '_', 1)
  ));
