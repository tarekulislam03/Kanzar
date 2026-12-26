-- Kanzar Jewellery: Neon Postgres Schema & Atomic Redemption Function

create extension if not exists pgcrypto;

-- 1. Profiles (extends Neon Auth users for staff/admin/account users)
create table if not exists public.profiles (
  id text primary key,
  email text not null,
  full_name text,
  phone text,
  role text not null default 'customer' check (role in ('customer', 'staff', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Customer Leads (from the frictionless customer privilege form)
create table if not exists public.customer_leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  whatsapp_no text not null unique,
  date_of_birth date,
  anniversary_date date,
  address text,
  consent_offers boolean not null default false,
  consent_privacy boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customer_leads_whatsapp on public.customer_leads (whatsapp_no);

-- 3. Offers (managed by admin)
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(10, 2) not null check (
    discount_value > 0
    and (discount_type <> 'percentage' or discount_value <= 100)
  ),
  valid_from timestamptz not null default now(),
  valid_until timestamptz not null,
  is_active boolean not null default true,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint offers_valid_range check (valid_until > valid_from)
);

-- 4. Coupons (one per customer per offer)
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers(id) on delete cascade,
  user_id text,
  lead_id uuid references public.customer_leads(id) on delete set null,
  code text not null unique,
  customer_name text not null,
  customer_phone text not null,
  expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'used')),
  used_at timestamptz,
  redeemed_by text,
  created_at timestamptz not null default now()
);

-- Allow guest-form claims (user_id nullable) and enforce one coupon per offer per WhatsApp number
alter table public.coupons alter column user_id drop not null;
alter table public.coupons add column if not exists lead_id uuid references public.customer_leads(id) on delete set null;
create unique index if not exists idx_coupons_offer_phone_unique on public.coupons (offer_id, customer_phone);
create index if not exists idx_coupons_code on public.coupons (code);
create index if not exists idx_coupons_user_id on public.coupons (user_id);

-- 5. Catalog Items (managed by admin)
create table if not exists public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('necklace', 'bangles', 'earrings', 'rings', 'bridal sets')),
  material text not null,
  images text[] not null default array['/images/catalog-1.png'],
  short_description text not null,
  price_display text default 'Price On Request',
  karat text default '22K Gold',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Atomic Server-Side Redemption Function
create or replace function public.redeem_coupon(p_code text, p_staff_id text)
returns jsonb
language plpgsql
as $$
declare
  v_staff_role text;
  v_code text;
  v_updated public.coupons%rowtype;
  v_existing public.coupons%rowtype;
  v_offer public.offers%rowtype;
begin
  select role into v_staff_role
  from public.profiles
  where id = p_staff_id;

  if v_staff_role is null or v_staff_role not in ('staff', 'admin') then
    return jsonb_build_object(
      'result', 'unauthorized',
      'message', 'Only authorized staff or admin can redeem coupons.'
    );
  end if;

  v_code := upper(trim(coalesce(p_code, '')));

  if v_code = '' then
    return jsonb_build_object(
      'result', 'invalid',
      'message', 'Please enter or scan a coupon code.'
    );
  end if;

  -- Single atomic update: only succeeds if active and not expired
  update public.coupons
  set status = 'used',
      used_at = now(),
      redeemed_by = p_staff_id
  where code = v_code
    and status = 'active'
    and expires_at > now()
  returning * into v_updated;

  if found then
    select * into v_offer from public.offers where id = v_updated.offer_id;
    return jsonb_build_object(
      'result', 'redeemed',
      'message', 'Coupon redeemed successfully.',
      'coupon', jsonb_build_object(
        'id', v_updated.id,
        'code', v_updated.code,
        'customer_name', v_updated.customer_name,
        'customer_phone', v_updated.customer_phone,
        'expires_at', v_updated.expires_at,
        'used_at', v_updated.used_at,
        'offer_title', v_offer.title,
        'discount_type', v_offer.discount_type,
        'discount_value', v_offer.discount_value
      )
    );
  end if;

  -- Inspect why the atomic update did not match
  select * into v_existing from public.coupons where code = v_code;

  if not found then
    return jsonb_build_object(
      'result', 'invalid',
      'message', 'Invalid coupon code. No matching coupon was found.'
    );
  end if;

  select * into v_offer from public.offers where id = v_existing.offer_id;

  if v_existing.status = 'used' then
    return jsonb_build_object(
      'result', 'already_used',
      'message', 'This coupon has already been redeemed.',
      'coupon', jsonb_build_object(
        'code', v_existing.code,
        'customer_name', v_existing.customer_name,
        'used_at', v_existing.used_at,
        'offer_title', v_offer.title,
        'discount_type', v_offer.discount_type,
        'discount_value', v_offer.discount_value
      )
    );
  end if;

  if v_existing.expires_at <= now() then
    return jsonb_build_object(
      'result', 'expired',
      'message', 'This coupon has expired and can no longer be redeemed.',
      'coupon', jsonb_build_object(
        'code', v_existing.code,
        'customer_name', v_existing.customer_name,
        'expires_at', v_existing.expires_at,
        'offer_title', v_offer.title,
        'discount_type', v_offer.discount_type,
        'discount_value', v_offer.discount_value
      )
    );
  end if;

  return jsonb_build_object(
    'result', 'invalid',
    'message', 'Coupon could not be redeemed.'
  );
end;
$$;
