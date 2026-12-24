-- Photo gallery. Organisers upload from the admin page; anyone can view.
-- Each photo is stored twice in the public "gallery" bucket: the full picture at `path`
-- and a small copy for the grid at `thumbs/<path>`. Both are resized in the browser before upload.

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  path text not null unique check (path ~ '^[a-z0-9-]+\.(jpg|webp)$'),
  caption text not null default '' check (length(caption) <= 200),
  width int not null check (width between 1 and 10000),
  height int not null check (height between 1 and 10000),
  created_at timestamptz not null default now()
);

alter table public.photos enable row level security;
grant select on public.photos to anon, authenticated;
grant insert, update (caption), delete on public.photos to authenticated;
create policy "read photos" on public.photos for select using (true);
create policy "admin adds photos" on public.photos for insert to authenticated with check (public.is_admin());
create policy "admin edits photos" on public.photos for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin deletes photos" on public.photos for delete to authenticated using (public.is_admin());

-- Public bucket: files are readable by URL without a policy. Only admins may add or remove them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gallery', 'gallery', true, 5242880, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "admin uploads gallery" on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery' and public.is_admin());
create policy "admin deletes gallery" on storage.objects for delete to authenticated
  using (bucket_id = 'gallery' and public.is_admin());
-- Deleting through the storage API first selects the object, so admins need to see them.
create policy "admin lists gallery" on storage.objects for select to authenticated
  using (bucket_id = 'gallery' and public.is_admin());

notify pgrst, 'reload schema';
