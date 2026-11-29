# Wishly — Supabase setup

## 1. Create a Supabase project
Create a project and keep its database password private.

## 2. Apply database migrations
For a new project, run the SQL files in `supabase/migrations/` in version order. For the connected Wishly project, the first four migrations are already applied; only run any migration that is newer than the latest version recorded in Supabase.

The newest migration adds HTTP(S)-only checks for gift image and shop links. It is safe for existing rows and is enforced for new or updated rows.

## 3. Add environment variables to Vercel
Project → Settings → Environment Variables:
- `NEXT_PUBLIC_SUPABASE_URL` — Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — publishable/anon key

Redeploy afterward.

## Security model
- Wishlist and gifts are publicly readable.
- Wishlist/gift writes are restricted to the owner.
- Reservations have no direct SELECT policy.
- Reservation status is exposed as a boolean only to visitors who are not the wishlist owner.
- Owner receives no reservation status rows.
- Reservations require login and gift_id is unique to prevent double booking.

Never expose or commit the Supabase service-role key.
