-- Scope reservation status to the requested public wishlist and never return it to its owner.
create or replace function public.gift_reservation_status(p_wishlist_id uuid)
returns table (gift_id uuid, is_reserved boolean)
language sql security definer set search_path = public stable as $$
  select g.id, (r.gift_id is not null)
  from public.gifts g
  join public.wishlists w on w.id = g.wishlist_id
  left join public.gift_reservations r on r.gift_id = g.id
  where g.wishlist_id = p_wishlist_id
    and auth.uid() is distinct from w.owner_id;
$$;
revoke execute on function public.gift_reservation_status(uuid) from public;
grant execute on function public.gift_reservation_status(uuid) to anon, authenticated;
