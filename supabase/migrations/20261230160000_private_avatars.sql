-- Profile photos were readable by anyone. Only their owner sees them in the app, so only they can open them.
update storage.buckets set public = false where id = 'avatars';

drop policy "avatars: public read" on storage.objects;
create policy "avatars: owner read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
