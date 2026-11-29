-- Keep reservation status privacy while allowing only the reserving visitor to release it.
create index if not exists gifts_wishlist_id_idx
  on public.gifts (wishlist_id);
create index if not exists gift_reservations_reserved_by_idx
  on public.gift_reservations (reserved_by);

-- Supersede the status RPC with a privacy-preserving boolean identifying only
-- whether the current caller owns the reservation (never expose user identity).
drop function if exists public.gift_reservation_status(uuid);
create function public.gift_reservation_status(p_wishlist_id uuid)
returns table (gift_id uuid, is_reserved boolean, is_reserved_by_me boolean)
language sql
security definer
set search_path = public
stable
as $$
  select
    g.id,
    (r.gift_id is not null),
    (r.reserved_by = auth.uid())
  from public.gifts g
  join public.wishlists w on w.id = g.wishlist_id
  left join public.gift_reservations r on r.gift_id = g.id
  where g.wishlist_id = p_wishlist_id
    and auth.uid() is distinct from w.owner_id;
$$;

revoke execute on function public.gift_reservation_status(uuid) from public;
grant execute on function public.gift_reservation_status(uuid) to anon, authenticated;

-- Evaluate auth.uid() once per statement instead of once per candidate row.
drop policy if exists "Owners can create wishlist" on public.wishlists;
create policy "Owners can create wishlist" on public.wishlists
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "Owners can update wishlist" on public.wishlists;
create policy "Owners can update wishlist" on public.wishlists
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Owners can delete wishlist" on public.wishlists;
create policy "Owners can delete wishlist" on public.wishlists
  for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Owners can add gifts" on public.gifts;
create policy "Owners can add gifts" on public.gifts
  for insert to authenticated
  with check (
    exists (
      select 1 from public.wishlists w
      where w.id = wishlist_id and w.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can edit gifts" on public.gifts;
create policy "Owners can edit gifts" on public.gifts
  for update to authenticated
  using (
    exists (
      select 1 from public.wishlists w
      where w.id = wishlist_id and w.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.wishlists w
      where w.id = wishlist_id and w.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can delete gifts" on public.gifts;
create policy "Owners can delete gifts" on public.gifts
  for delete to authenticated
  using (
    exists (
      select 1 from public.wishlists w
      where w.id = wishlist_id and w.owner_id = (select auth.uid())
    )
  );
