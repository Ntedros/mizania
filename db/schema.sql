-- Mizania: receipts and what the AI read from them. Safe to run more than once.

create table if not exists categories (
  id serial primary key,
  name text not null unique,
  sort int not null default 100,
  active boolean not null default true
);

create table if not exists receipts (
  id serial primary key,
  status text not null default 'review' check (status in ('reading', 'review', 'saved', 'failed')),
  vendor text,
  vendor_address text,
  receipt_date date,
  receipt_number text,
  payment_method text check (payment_method in ('cash', 'debit', 'credit', 'cheque', 'e-transfer', 'other')),
  card_last4 text check (card_last4 is null or card_last4 ~ '^[0-9]{4}$'),
  currency text not null default 'CAD',
  subtotal numeric(12, 2),
  gst numeric(12, 2),
  pst numeric(12, 2),
  other_tax numeric(12, 2),
  tip numeric(12, 2),
  total numeric(12, 2),
  category text,
  notes text,
  line_items jsonb not null default '[]',
  -- What the AI read before anyone changed it, and how sure it was, kept for checking accuracy later.
  ai_read jsonb,
  ai_model text,
  ai_ms int,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  saved_at timestamptz
);
create index if not exists receipts_date on receipts (receipt_date desc);
create index if not exists receipts_status on receipts (status);

-- What the CRA asks for before you claim GST back: the supplier's GST number ($100+) and your name ($500+).
alter table receipts add column if not exists supplier_gst_number text check (supplier_gst_number is null or supplier_gst_number ~ '^[0-9]{9} RT[0-9]{4}$');
alter table receipts add column if not exists billed_to text;

-- The photo, kept as proof. The CRA asks businesses to keep records for six years.
create table if not exists receipt_images (
  receipt_id int primary key references receipts(id) on delete cascade,
  mime text not null,
  bytes bytea not null,
  width int,
  height int
);

insert into categories (name, sort) values
  ('Produce', 10), ('Meat and seafood', 20), ('Dry goods and spices', 30), ('Dairy and eggs', 40), ('Drinks', 50),
  ('Packaging and takeout', 60), ('Cleaning and supplies', 70), ('Kitchen equipment', 80), ('Repairs and maintenance', 90),
  ('Utilities', 100), ('Rent', 110), ('Fuel and delivery', 120), ('Marketing', 130), ('Software and phone', 140),
  ('Bank and card fees', 150), ('Office', 160), ('Other', 999)
on conflict (name) do nothing;

-- Nothing is reachable through Supabase's public API; the app talks to Postgres directly.
do $$
declare t text;
begin
  foreach t in array array['categories', 'receipts', 'receipt_images'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Vendor memory: what you chose last time for each vendor, filled in automatically next time.
create table if not exists vendor_rules (
  vendor_key text primary key,
  vendor text not null,
  category text,
  payment_method text check (payment_method in ('cash', 'debit', 'credit', 'cheque', 'e-transfer', 'other')),
  card_last4 text check (card_last4 is null or card_last4 ~ '^[0-9]{4}$'),
  supplier_gst_number text check (supplier_gst_number is null or supplier_gst_number ~ '^[0-9]{9} RT[0-9]{4}$'),
  uses int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table vendor_rules enable row level security;
-- Which fields on a receipt came from vendor memory rather than the AI, so the review screen can say so.
alter table receipts add column if not exists from_memory text[] not null default '{}';

-- PDF invoices are kept the same way as photos.
alter table receipt_images drop constraint if exists receipt_images_mime_check;
alter table receipt_images add constraint receipt_images_mime_check check (mime in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf'));

-- ---------------------------------------------------------------------------------------------
-- Accounts: each business has its own receipts. People sign in with Google.
-- Business 1 is the original shop: everything made before accounts existed belongs to it.
create table if not exists businesses (
  id serial primary key,
  name text not null,
  created_at timestamptz not null default now()
);
insert into businesses (id, name) values (1, 'My business') on conflict (id) do nothing;
select setval(pg_get_serial_sequence('businesses', 'id'), greatest((select max(id) from businesses), 1));

create table if not exists users (
  id serial primary key,
  google_sub text not null unique,
  email text not null,
  name text,
  business_id int not null references businesses(id),
  created_at timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);
create index if not exists users_business on users (business_id);

-- Every receipt and vendor rule belongs to one business. Old rows go to business 1, then new rows must say which.
alter table receipts add column if not exists business_id int not null default 1 references businesses(id);
alter table receipts alter column business_id drop default;
create index if not exists receipts_business_date on receipts (business_id, receipt_date desc);
drop index if exists receipts_dupe;
create index if not exists receipts_business_dupe on receipts (business_id, lower(vendor), receipt_date, total);

alter table vendor_rules add column if not exists business_id int not null default 1 references businesses(id);
alter table vendor_rules alter column business_id drop default;
-- Two businesses can both buy from Costco, so a vendor is remembered per business.
do $$
begin
  if not exists (
    select 1 from information_schema.key_column_usage
    where table_name = 'vendor_rules' and constraint_name = 'vendor_rules_pkey' and column_name = 'business_id'
  ) then
    alter table vendor_rules drop constraint vendor_rules_pkey;
    alter table vendor_rules add primary key (business_id, vendor_key);
  end if;
end $$;

-- Spend cap: AI reads per business per day. A read is counted before the AI is called.
create table if not exists ai_usage (
  business_id int not null references businesses(id) on delete cascade,
  day date not null,
  reads int not null default 0,
  primary key (business_id, day)
);

-- Wrong PIN tries, kept in the database so a restart or a second server doesn't reset the count.
create table if not exists login_attempts (
  key text primary key,
  fails int not null default 0,
  window_start timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['businesses', 'users', 'ai_usage', 'login_attempts'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
