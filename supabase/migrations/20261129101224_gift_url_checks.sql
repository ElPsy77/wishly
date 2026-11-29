-- Only allow http(s) links in gift image and shop URLs (blocks javascript: and similar).
-- NOT VALID: enforced for all new inserts/updates without failing on any legacy rows.
alter table public.gifts drop constraint if exists gifts_image_url_http;
alter table public.gifts add constraint gifts_image_url_http
  check (image_url = '' or image_url ~* '^https?://') not valid;

alter table public.gifts drop constraint if exists gifts_shop_url_http;
alter table public.gifts add constraint gifts_shop_url_http
  check (shop_url = '' or shop_url ~* '^https?://') not valid;
