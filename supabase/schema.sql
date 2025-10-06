-- Updated schema WITHOUT location fields
-- Table
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  phone_number text not null,
  name text not null,
  address text not null,
  photo_url text,
  device_id text not null,
  created_at timestamptz not null default now()
);

-- Basic data sanity
alter table public.submissions
  add constraint phone_number_digits check (phone_number ~ '^[0-9]{10}$');

-- Uniqueness: One per device
create unique index if not exists submissions_device_unique on public.submissions(device_id);

-- Optional: One per phone number
-- create unique index if not exists submissions_phone_unique on public.submissions(phone_number);

-- Helpful indexes
create index if not exists submissions_created_at_idx on public.submissions(created_at desc);
create index if not exists submissions_phone_idx on public.submissions(phone_number);

-- Enable RLS
alter table public.submissions enable row level security;

-- Allow inserts from anon
create policy "anon can insert submissions"
on public.submissions
for insert
to anon
with check (true);

-- Storage policies for photos bucket
create policy "anon can upload to photos"
on storage.objects for insert
to anon
with check ( bucket_id = 'photos' );

create policy "anon can read photos"
on storage.objects for select
to anon
using ( bucket_id = 'photos' );

