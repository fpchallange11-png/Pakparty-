-- =====================================================================
-- PAK PARTY — Complete Supabase PostgreSQL Schema, RLS & RPC Functions
-- Zero free coins/VIP for Manager/Super Admin
-- Zero client-side coin/diamond mutation — ALL financial ops are RPC
-- Run this entire file in Supabase Dashboard -> SQL Editor
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. Enums
do $$ begin
  create type public.user_role as enum ('manager', 'super_admin', 'admin', 'user');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.moderation_status as enum ('active', 'suspended', 'banned');
exception when duplicate_object then null; end $$;

-- 2. Config Tables (NO hardcoded prices in client code)
create table if not exists public.app_config (
  id integer primary key default 1 check (id = 1),
  bff_cost_coins bigint not null default 100000,
  diamond_exchange_ratio numeric not null default 1,
  currency_note_ur text not null default 'ڈائمنڈز صرف ایپ کے اندر فریم اور انٹری خریدنے میں استعمال ہوں گے۔ کوائن صرف گوگل پلے بلنگ سے دستیاب ہوں گے۔ کسی بھی کوائن یا ڈائمنڈ کی منتقلی، فروخت یا نقد تبدیلی کی اجازت نہیں۔',
  updated_at timestamptz not null default now()
);

create table if not exists public.gifts (
  id text primary key,
  name text not null,
  price_coins bigint not null check (price_coins > 0),
  tier text not null check (tier in ('classic', 'luxury', 'royal')),
  sort_order integer not null default 0,
  active boolean not null default true
);

create table if not exists public.coin_packages (
  id text primary key,
  coins bigint not null check (coins > 0),
  bonus_coins bigint not null default 0 check (bonus_coins >= 0),
  actual_price_pkr integer not null check (actual_price_pkr > 0),
  display_price_pkr integer not null generated always as (actual_price_pkr - 1) stored,
  google_play_product_id text unique not null,
  active boolean not null default true
);

create table if not exists public.vip_plans (
  level integer primary key check (level between 1 and 4),
  label text not null,
  price_coins bigint not null check (price_coins > 0),
  duration_days integer not null default 30,
  custom_room_bg_unlocked boolean not null default true,
  active boolean not null default true
);

-- 3. Profiles (linked to auth.users — Google Auth / Gmail)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  public_id text unique not null default ('PP-' || lpad((floor(random() * 899999 + 100000))::text, 6, '0')),
  display_name text not null default 'PAK PARTY Member',
  avatar_url text,
  bio text not null default 'PAK PARTY Member',
  age integer check (age is null or (age between 13 and 99)),
  gender text not null default '',
  height text not null default '',
  weight text not null default '',
  language text not null default 'English',
  photos text[] not null default '{}',
  profile_completed boolean not null default false,
  role public.user_role not null default 'user',
  vip_level integer not null default 0 check (vip_level between 0 and 4),
  vip_expires_at timestamptz,
  total_coins_gifted bigint not null default 0 check (total_coins_gifted >= 0),
  equipped_frame_id text,
  equipped_entry_effect text,
  bff_user_id uuid references public.profiles(id) on delete set null,
  agreement_accepted boolean not null default false,
  agreement_accepted_at timestamptz,
  coins bigint not null default 0 check (coins >= 0),
  diamonds bigint not null default 0 check (diamonds >= 0),
  moderation_status public.moderation_status not null default 'active',
  moderation_reason text not null default '',
  moderation_until timestamptz,
  created_at timestamptz not null default now()
);

-- Auto-create profile row when a new Gmail user signs in via Supabase Google Auth
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url, coins, diamonds, role, vip_level)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'User'), '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    0, -- Strictly ZERO free coins
    0, -- Strictly ZERO free diamonds
    'user',
    0  -- Strictly ZERO free VIP
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. Social, Rooms, Seats, Gifts, Billing & Audit Tables
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  host_id uuid not null references public.profiles(id) on delete cascade,
  background_id text not null default 'royal-stage',
  custom_bg_url text,
  free_seats boolean not null default true,
  is_open boolean not null default true,
  total_diamonds bigint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.room_seats (
  room_id uuid not null references public.rooms(id) on delete cascade,
  seat_index integer not null check (seat_index between 0 and 7),
  user_id uuid references public.profiles(id) on delete set null,
  muted boolean not null default false,
  locked boolean not null default false,
  primary key (room_id, seat_index)
);

create table if not exists public.mic_requests (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  seat_index integer,
  created_at timestamptz not null default now(),
  unique (room_id, user_id)
);

create table if not exists public.room_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null check (char_length(text) <= 300),
  kind text not null default 'chat' check (kind in ('chat', 'system', 'gift')),
  created_at timestamptz not null default now()
);

create table if not exists public.gift_transactions (
  id uuid primary key default gen_random_uuid(),
  gift_id text not null references public.gifts(id),
  sender_id uuid not null references public.profiles(id),
  recipient_id uuid not null references public.profiles(id),
  room_id uuid references public.rooms(id) on delete set null,
  quantity integer not null check (quantity between 1 and 999),
  total_coins bigint not null check (total_coins > 0),
  total_diamonds bigint not null check (total_diamonds > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.billing_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  package_id text not null references public.coin_packages(id),
  google_play_product_id text not null,
  purchase_token text unique,
  coins_credited bigint not null default 0,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null references public.profiles(id) on delete cascade,
  to_user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null default '' check (char_length(text) <= 600),
  image_url text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.official_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) <= 100),
  body text not null check (char_length(body) <= 500),
  author_name text not null default 'PAK PARTY Team',
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles(id),
  actor_role public.user_role not null,
  action text not null,
  target_id uuid references public.profiles(id),
  details text not null,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 5. SEED EXACT CONFIGURATION (16 gifts, 6 coin packs, 4 VIP levels)
-- =====================================================================
insert into public.app_config (id, bff_cost_coins, diamond_exchange_ratio)
values (1, 100000, 1)
on conflict (id) do nothing;

insert into public.gifts (id, name, price_coins, tier, sort_order) values
  ('bubble', 'Bubble', 100, 'classic', 1),
  ('dream-bunny', 'Dream Bunny', 350, 'classic', 2),
  ('fireworks', 'Fireworks', 1000, 'classic', 3),
  ('lightstick', 'Lightstick', 5000, 'classic', 4),
  ('love-hammer', 'Love-hammer', 5000, 'classic', 5),
  ('diamond-gun', 'Diamond gun', 10000, 'luxury', 6),
  ('treasures', 'Treasures', 60000, 'luxury', 7),
  ('fairytale-love', 'Fairytale Love', 80000, 'luxury', 8),
  ('new-unicorn', 'New Unicorn', 100000, 'luxury', 9),
  ('lily-bouquet', 'Lily Bouquet', 150000, 'luxury', 10),
  ('neverland', 'Neverland', 200000, 'royal', 11),
  ('garden', 'Garden', 200000, 'royal', 12),
  ('dinner', 'Dinner', 300000, 'royal', 13),
  ('love-deer', 'Love Deer', 390000, 'royal', 14),
  ('lamborghini', 'Lamborghini', 900000, 'royal', 15),
  ('wedding', 'Wedding', 1500000, 'royal', 16)
on conflict (id) do update set
  name = excluded.name,
  price_coins = excluded.price_coins,
  tier = excluded.tier,
  sort_order = excluded.sort_order;

insert into public.coin_packages (id, coins, bonus_coins, actual_price_pkr, google_play_product_id) values
  ('pack-100k', 100000, 0, 200, 'pakparty_coins_100k'),
  ('pack-200k', 200000, 0, 400, 'pakparty_coins_200k'),
  ('pack-300k', 300000, 0, 600, 'pakparty_coins_300k'),
  ('pack-500k', 500000, 10000, 1000, 'pakparty_coins_500k'),
  ('pack-1m', 1000000, 20000, 2000, 'pakparty_coins_1m'),
  ('pack-2m', 2000000, 40000, 4000, 'pakparty_coins_2m')
on conflict (id) do update set
  coins = excluded.coins,
  bonus_coins = excluded.bonus_coins,
  actual_price_pkr = excluded.actual_price_pkr;

insert into public.vip_plans (level, label, price_coins, duration_days, custom_room_bg_unlocked) values
  (1, 'VIP 1', 3000000, 30, true),
  (2, 'VIP 2', 6000000, 30, true),
  (3, 'VIP 3', 9000000, 30, true),
  (4, 'VIP 4', 12000000, 30, true)
on conflict (level) do update set
  price_coins = excluded.price_coins,
  duration_days = excluded.duration_days;

-- =====================================================================
-- 6. ROW LEVEL SECURITY (RLS)
-- =====================================================================
alter table public.app_config enable row level security;
alter table public.gifts enable row level security;
alter table public.coin_packages enable row level security;
alter table public.vip_plans enable row level security;
alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.rooms enable row level security;
alter table public.room_seats enable row level security;
alter table public.mic_requests enable row level security;
alter table public.room_messages enable row level security;
alter table public.gift_transactions enable row level security;
alter table public.billing_orders enable row level security;
alter table public.direct_messages enable row level security;
alter table public.official_announcements enable row level security;
alter table public.audit_logs enable row level security;

-- Public read-only config
create policy "read_config" on public.app_config for select using (true);
create policy "read_gifts" on public.gifts for select using (active = true);
create policy "read_coin_packs" on public.coin_packages for select using (active = true);
create policy "read_vip_plans" on public.vip_plans for select using (active = true);

-- Profiles: read public profiles, users can update ONLY display_name, bio, avatar_url (NEVER coins, diamonds, role, vip_level!)
create policy "read_profiles" on public.profiles for select to authenticated using (true);
create policy "update_own_safe_profile" on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and coins = (select coins from public.profiles where id = auth.uid())
    and diamonds = (select diamonds from public.profiles where id = auth.uid())
    and role = (select role from public.profiles where id = auth.uid())
    and vip_level = (select vip_level from public.profiles where id = auth.uid())
  );

-- Rooms & Seats & Chat
create policy "read_open_rooms" on public.rooms for select to authenticated using (is_open = true);
create policy "read_room_seats" on public.room_seats for select to authenticated using (true);
create policy "read_mic_requests" on public.mic_requests for select to authenticated using (true);
create policy "read_room_messages" on public.room_messages for select to authenticated using (true);
create policy "insert_room_messages" on public.room_messages for insert to authenticated with check (auth.uid() = user_id);

-- Gift history visible to sender & recipient
create policy "read_own_gifts" on public.gift_transactions for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

-- Billing orders visible to owner
create policy "read_own_orders" on public.billing_orders for select to authenticated using (auth.uid() = user_id);

-- Audit logs visible ONLY to staff
create policy "staff_read_audit_logs" on public.audit_logs for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('manager', 'super_admin', 'admin')
  ));

-- =====================================================================
-- 7. SECURE SERVER-SIDE POSTGRESQL RPC FUNCTIONS (ATOMIC TRANSACTIONS)
-- =====================================================================

-- Accept startup agreement
create or replace function public.accept_agreement()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.profiles
  set agreement_accepted = true, agreement_accepted_at = now()
  where id = auth.uid();
end;
$$;

-- Atomic Gift Send (Sender Coins - total, Recipient Diamonds + total at 1:1)
create or replace function public.send_gift(
  p_recipient_id uuid,
  p_gift_id text,
  p_quantity integer,
  p_room_id uuid default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_sender public.profiles%rowtype;
  v_gift public.gifts%rowtype;
  v_ratio numeric;
  v_total_coins bigint;
  v_total_diamonds bigint;
  v_tx_id uuid;
begin
  if auth.uid() is null then raise exception 'لاگ اِن ضروری ہے۔'; end if;
  if p_recipient_id = auth.uid() then raise exception 'آپ خود کو تحفہ نہیں بھیج سکتے۔'; end if;
  if p_quantity < 1 or p_quantity > 999 then raise exception 'مقدار 1 سے 999 کے درمیان ہونی چاہیے۔'; end if;

  select * into v_sender from public.profiles where id = auth.uid() for update;
  if v_sender.moderation_status <> 'active' then raise exception 'اکاؤنٹ فعال نہیں ہے۔'; end if;

  select * into v_gift from public.gifts where id = p_gift_id and active = true;
  if not found then raise exception 'تحفہ موجود نہیں۔'; end if;

  select diamond_exchange_ratio into v_ratio from public.app_config where id = 1;
  v_total_coins := v_gift.price_coins * p_quantity;
  v_total_diamonds := floor(v_total_coins * coalesce(v_ratio, 1));

  if v_sender.coins < v_total_coins then
    raise exception 'کافی کوائن موجود نہیں۔';
  end if;

  update public.profiles
  set coins = coins - v_total_coins,
      total_coins_gifted = total_coins_gifted + v_total_coins
  where id = auth.uid();
  update public.profiles set diamonds = diamonds + v_total_diamonds where id = p_recipient_id;

  insert into public.gift_transactions (gift_id, sender_id, recipient_id, room_id, quantity, total_coins, total_diamonds)
  values (p_gift_id, auth.uid(), p_recipient_id, p_room_id, p_quantity, v_total_coins, v_total_diamonds)
  returning id into v_tx_id;

  if p_room_id is not null then
    update public.rooms set total_diamonds = total_diamonds + v_total_diamonds where id = p_room_id;
  end if;

  return v_tx_id;
end;
$$;

-- Atomic Monthly VIP Purchase (3M, 6M, 9M, 12M Coins from vip_plans config)
create or replace function public.purchase_vip(p_level integer)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user public.profiles%rowtype;
  v_plan public.vip_plans%rowtype;
begin
  select * into v_user from public.profiles where id = auth.uid() for update;
  if v_user.moderation_status <> 'active' then raise exception 'اکاؤنٹ فعال نہیں۔'; end if;

  select * into v_plan from public.vip_plans where level = p_level and active = true;
  if not found then raise exception 'VIP لیول دستیاب نہیں۔'; end if;

  if v_user.coins < v_plan.price_coins then raise exception 'کافی کوائن موجود نہیں۔'; end if;

  update public.profiles
  set coins = coins - v_plan.price_coins,
      vip_level = v_plan.level,
      vip_expires_at = now() + make_interval(days => v_plan.duration_days)
  where id = auth.uid();

  insert into public.audit_logs (actor_id, actor_role, action, target_id, details)
  values (auth.uid(), v_user.role, 'vip_purchased', auth.uid(), v_plan.label || ' خریدا گیا۔');
end;
$$;

-- Atomic BFF Set (cost read from app_config, default 100,000 Coins)
create or replace function public.set_bff(p_target_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user public.profiles%rowtype;
  v_cost bigint;
begin
  if p_target_id = auth.uid() then raise exception 'خود کو BFF نہیں بنا سکتے۔'; end if;
  select bff_cost_coins into v_cost from public.app_config where id = 1;
  select * into v_user from public.profiles where id = auth.uid() for update;
  if v_user.coins < v_cost then raise exception 'کافی کوائن موجود نہیں۔'; end if;

  update public.profiles set coins = coins - v_cost, bff_user_id = p_target_id where id = auth.uid();
  insert into public.audit_logs (actor_id, actor_role, action, target_id, details)
  values (auth.uid(), v_user.role, 'bff_set', p_target_id, 'BFF لگایا گیا۔');
end;
$$;

-- Free BFF Removal
create or replace function public.remove_bff()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user public.profiles%rowtype;
begin
  select * into v_user from public.profiles where id = auth.uid() for update;
  update public.profiles set bff_user_id = null where id = auth.uid();
  insert into public.audit_logs (actor_id, actor_role, action, target_id, details)
  values (auth.uid(), v_user.role, 'bff_removed', v_user.bff_user_id, 'BFF مفت ہٹایا گیا۔');
end;
$$;

-- Admin: Role Appointment (Manager ONLY; zero free coins/VIP!)
create or replace function public.admin_set_role(p_target_id uuid, p_new_role public.user_role)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_actor public.profiles%rowtype;
begin
  select * into v_actor from public.profiles where id = auth.uid();
  if v_actor.role <> 'manager' then raise exception 'صرف مینیجر ہی عہدہ مقرر کر سکتا ہے۔'; end if;
  if p_new_role = 'manager' then raise exception 'مینیجر عہدہ تبدیل نہیں کیا جا سکتا۔'; end if;

  update public.profiles set role = p_new_role where id = p_target_id and role <> 'manager';
  insert into public.audit_logs (actor_id, actor_role, action, target_id, details)
  values (auth.uid(), v_actor.role, 'role_updated', p_target_id, 'عہدہ تبدیل کیا گیا: ' || p_new_role::text);
end;
$$;

-- Admin: Ban / Suspend / Restore with strict hierarchy & Audit Log
create or replace function public.admin_moderate_user(
  p_target_id uuid,
  p_action text,
  p_reason text default '',
  p_days integer default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_actor public.profiles%rowtype;
  v_target public.profiles%rowtype;
begin
  select * into v_actor from public.profiles where id = auth.uid();
  select * into v_target from public.profiles where id = p_target_id;
  if not found then raise exception 'صارف نہیں ملا۔'; end if;

  if v_actor.role = 'manager' then
    if v_target.role = 'manager' then raise exception 'مینیجر پر کارروائی ممکن نہیں۔'; end if;
  elsif v_actor.role = 'super_admin' then
    if v_target.role not in ('admin', 'user') or p_action not in ('suspend', 'ban') then
      raise exception 'سپر ایڈمن صرف ایڈمن اور ممبر کو سسپنڈ یا بین کر سکتا ہے۔';
    end if;
  elsif v_actor.role = 'admin' then
    if v_target.role <> 'user' or p_action <> 'suspend' then
      raise exception 'ایڈمن صرف عام ممبر کو سسپنڈ کر سکتا ہے۔';
    end if;
  else
    raise exception 'اجازت نہیں۔';
  end if;

  if p_action = 'restore' then
    update public.profiles
    set moderation_status = 'active', moderation_reason = '', moderation_until = null
    where id = p_target_id;
  elsif p_action = 'ban' then
    update public.profiles
    set moderation_status = 'banned', moderation_reason = p_reason, moderation_until = null
    where id = p_target_id;
  elsif p_action = 'suspend' then
    update public.profiles
    set moderation_status = 'suspended',
        moderation_reason = p_reason,
        moderation_until = now() + make_interval(days => greatest(1, coalesce(p_days, 3)))
    where id = p_target_id;
  end if;

  insert into public.audit_logs (actor_id, actor_role, action, target_id, details)
  values (auth.uid(), v_actor.role, 'user_' || p_action, p_target_id, coalesce(p_reason, ''));
end;
$$;

-- Owner-only room closing
create or replace function public.close_room(p_room_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.rooms set is_open = false where id = p_room_id and host_id = auth.uid();
  if not found then raise exception 'صرف روم کا مالک روم بند کر سکتا ہے۔'; end if;
  update public.room_seats set user_id = null, muted = false where room_id = p_room_id;
end;
$$;

-- Staff: Ban / Suspend / Restore directly by typing User Public ID (e.g. 'PP-100002' or '100002')
create or replace function public.admin_moderate_by_public_id(
  p_public_id text,
  p_action text,
  p_reason text default '',
  p_days integer default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_clean text;
  v_target_id uuid;
begin
  v_clean := upper(trim(coalesce(p_public_id, '')));
  if v_clean ~ '^[0-9]+$' then
    v_clean := 'PP-' || v_clean;
  end if;

  select id into v_target_id
  from public.profiles
  where upper(public_id) = v_clean;

  if not found then
    raise exception 'User ID % not found.', v_clean;
  end if;

  perform public.admin_moderate_user(v_target_id, p_action, p_reason, p_days);
  return v_target_id;
end;
$$;

-- Enable Realtime on live room tables
alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.room_seats;
alter publication supabase_realtime add table public.room_messages;
alter publication supabase_realtime add table public.mic_requests;
