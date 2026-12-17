insert into storage.buckets(id,name,public,file_size_limit) values('hub-media','hub-media',true,52428800) on conflict(id) do nothing;
create policy hub_file_add on storage.objects for insert to authenticated with check (bucket_id='hub-media' and public.hub_is_admin());
