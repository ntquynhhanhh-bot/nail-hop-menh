-- Chạy 1 lần trong Supabase: SQL Editor > New query > dán toàn bộ > Run.

-- Bảng lưu thông tin mẫu nail
create table if not exists public.nails (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  path text not null,
  n text check (char_length(n) <= 80),
  sh text check (sh in ('vuong','oval','tron','almond','nhon','coffin')),
  st text check (char_length(st) <= 300),
  e text[] check (cardinality(e) <= 5),
  w int, h int
);
alter table public.nails enable row level security;

-- Cho web truy cập bảng: chỉ xem và thêm, không sửa/xóa.
revoke all on public.nails from anon, authenticated;
grant select, insert on public.nails to anon, authenticated;

-- Ai cũng xem được, ai cũng thêm được (không cần đăng nhập). Không ai sửa/xóa được từ web.
drop policy if exists "nails_read" on public.nails;
create policy "nails_read" on public.nails for select to anon, authenticated using (true);
drop policy if exists "nails_insert" on public.nails;
create policy "nails_insert" on public.nails for insert to anon, authenticated
  with check (path ~ '^u/[A-Za-z0-9._-]+$');

-- Kho ảnh công khai, chỉ nhận ảnh, tối đa 5 MB mỗi ảnh
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nails', 'nails', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "nails_upload" on storage.objects;
create policy "nails_upload" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'nails' and (storage.foldername(name))[1] = 'u');
