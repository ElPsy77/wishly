# Wishly

A minimalist wishlist app built with Next.js and Supabase.

## Development
```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill in Supabase URL and anon/publishable key.

See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for database and privacy setup.

## Deploy notes
- Supabase → Authentication → URL Configuration: add your site URL and `https://<your-domain>/auth/callback` to Redirect URLs.
- Run every file in `supabase/migrations/` in version order. The newer migrations restrict gift links to http(s) and configure owner-only image uploads to the public `gift-images` bucket.
