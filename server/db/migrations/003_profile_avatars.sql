-- Allow authenticated users to upload to bucket "profile-avatars" only inside their own folder: <uid>/...
<<<<<<< HEAD
<<<<<<< HEAD
-- Note: RLS is already enabled on storage.objects by Supabase
=======

alter table storage.objects enable row level security;
>>>>>>> e8f9bcb (Create SQL for profile table altering to allow users to upload their avatars)
=======
-- Note: RLS is already enabled on storage.objects by Supabase
>>>>>>> 5095546 (Update profile image upload sql query)

drop policy if exists "profile_avatars_read_public" on storage.objects;
create policy "profile_avatars_read_public"
on storage.objects
for select
to public
using (bucket_id = 'profile-avatars');

drop policy if exists "profile_avatars_insert_own_folder" on storage.objects;
create policy "profile_avatars_insert_own_folder"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'profile-avatars'
  and auth.uid()::text = (storage.foldername(name))[1]
);

drop policy if exists "profile_avatars_update_own_folder" on storage.objects;
create policy "profile_avatars_update_own_folder"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'profile-avatars'
  and auth.uid()::text = (storage.foldername(name))[1]
)
with check (
  bucket_id = 'profile-avatars'
  and auth.uid()::text = (storage.foldername(name))[1]
);

drop policy if exists "profile_avatars_delete_own_folder" on storage.objects;
create policy "profile_avatars_delete_own_folder"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'profile-avatars'
  and auth.uid()::text = (storage.foldername(name))[1]
<<<<<<< HEAD
<<<<<<< HEAD
);
=======
);

>>>>>>> e8f9bcb (Create SQL for profile table altering to allow users to upload their avatars)
=======
);
>>>>>>> 5095546 (Update profile image upload sql query)
