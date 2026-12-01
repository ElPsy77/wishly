-- Keep the legacy single URL column during the rollout for older clients.
alter table public.gifts
  add column if not exists shop_urls text[] not null default '{}'::text[];

update public.gifts
set shop_urls = array[shop_url]
where cardinality(shop_urls) = 0
  and nullif(btrim(shop_url), '') is not null;
