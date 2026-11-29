-- Wishly initial schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  title text not null default 'My wishlist',
  description text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  wishlist_id uuid not null references public.wishlists(id) on delete cascade,
  title text not null,
  description text not null default '',
  image_url text not null default '',
  price numeric(12,2),
  currency text not null default 'KZT',
  shop_url text not null default '',
  category text not null default 'Other',
  created_at timestamptz not null default now()
);

create table if not exists public.gift_reservations (
  gift_id uuid primary key references public.gifts(id) on delete cascade,
  reserved_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.wishlists enable row level security;
alter table public.gifts enable row level security;
alter table public.gift_reservations enable row level security;


create policy "Public can read wishlists" on public.wishlists for select using (true);
create policy "Owners can create wishlist" on public.wishlists for insert to authenticated with check (owner_id = auth.uid());
create policy "Owners can update wishlist" on public.wishlists for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owners can delete wishlist" on public.wishlists for delete to authenticated using (owner_id = auth.uid());

create policy "Public can read gifts" on public.gifts for select using (true);
create policy "Owners can add gifts" on public.gifts for insert to authenticated with check (
  exists (select 1 from public.wishlists w where w.id = wishlist_id and w.owner_id = auth.uid())
);
create policy "Owners can edit gifts" on public.gifts for update to authenticated using (
  exists (select 1 from public.wishlists w where w.id = wishlist_id and w.owner_id = auth.uid())
) with check (
  exists (select 1 from public.wishlists w where w.id = wishlist_id and w.owner_id = auth.uid())
);
create policy "Owners can delete gifts" on public.gifts for delete to authenticated using (
  exists (select 1 from public.wishlists w where w.id = wishlist_id and w.owner_id = auth.uid())
);

-- Reservations are private. No direct table access is granted.
create or replace function public.reserve_gift(p_gift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to reserve a gift'; end if;
  select w.owner_id into v_owner from public.gifts g join public.wishlists w on w.id = g.wishlist_id where g.id = p_gift_id;
  if v_owner is null then raise exception 'Gift not found'; end if;
  if v_owner = auth.uid() then raise exception 'Wishlist owner cannot reserve their own gift'; end if;
  insert into public.gift_reservations(gift_id, reserved_by) values (p_gift_id, auth.uid());
end; $$;


create or replace function public.release_gift(p_gift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from public.gift_reservations where gift_id = p_gift_id and reserved_by = auth.uid();
end; $$;


create or replace function public.gift_reservation_status()
returns table (gift_id uuid, is_reserved boolean)
language sql security definer set search_path = public stable as $$
  select g.id, (r.gift_id is not null)
  from public.gifts g join public.wishlists w on w.id = g.wishlist_id
  left join public.gift_reservations r on r.gift_id = g.id
  where auth.uid() is distinct from w.owner_id;
$$;


revoke all on public.gift_reservations from public, anon, authenticated;
revoke execute on function public.reserve_gift(uuid) from public, anon;
revoke execute on function public.release_gift(uuid) from public, anon;
revoke execute on function public.gift_reservation_status() from public;
grant execute on function public.reserve_gift(uuid) to authenticated;
grant execute on function public.release_gift(uuid) to authenticated;
grant execute on function public.gift_reservation_status() to anon, authenticated;