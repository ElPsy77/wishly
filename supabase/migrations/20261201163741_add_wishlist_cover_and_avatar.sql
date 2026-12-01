alter table public.wishlists
  add column if not exists cover_image_url text not null default '',
  add column if not exists avatar_url text not null default '';
