-- Run this in Supabase SQL editor for project ivzpadontddelxulgvtm

-- 1) Enable required extensions
create extension if not exists "uuid-ossp";

-- 2) Create submissions table
create table if not exists public.submissions (
  id uuid primary key default uuid_generate_v4(),
  phone text not null,
  head_of_household_name text not null,
  address text not null,
  latitude numeric null,
  longitude numeric null,
  photo_url text not null,
  device_id text null,
  ref text null,
  created_at timestamptz not null default now()
);

-- 3) One-time rule: unique by phone
create unique index if not exists submissions_phone_key on public.submissions (phone);

-- 4) Enable RLS and add policies: insert-only for anon, no select/update/delete
alter table public.submissions enable row level security;

drop policy if exists "anon can insert submissions" on public.submissions;
create policy "anon can insert submissions"
  on public.submissions for insert
  to anon
  with check (
    -- Basic server-side guards
    char_length(regexp_replace(phone, '[^0-9]', '', 'g')) = 10 and
    photo_url is not null and
    head_of_household_name is not null and
    address is not null
  );

-- Explicitly block other operations (RLS denies by default if no policy)

-- Create bucket with compatible columns only
insert into storage.buckets (id, name)
select 'photos', 'photos'
where not exists (
  select 1 from storage.buckets where id = 'photos'
);

-- 6) Storage policies for the photos bucket
-- Allow anyone to read photos (public bucket)
drop policy if exists "public can read photos" on storage.objects;
create policy "public can read photos"
  on storage.objects for select
  to public
  using (bucket_id = 'photos');

-- Allow anon to upload images to photos bucket
drop policy if exists "anon can upload photos" on storage.objects;
create policy "anon can upload photos"
  on storage.objects for insert
  to anon
  with check (
    bucket_id = 'photos'
  );

-- Optionally, restrict delete/update (none by default)


