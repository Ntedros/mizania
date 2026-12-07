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
create index if not exists receipts_dupe on receipts (lower(vendor), receipt_date, total);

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
