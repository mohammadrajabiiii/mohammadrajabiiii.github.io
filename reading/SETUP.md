# Reading tracker setup

The page lives at https://morajabi.me/reading/ and is deliberately absent from the site's navigation. noindex is not security: authentication and database row-level security are the access controls.

1. Create a Supabase project at https://supabase.com/.
2. Run all of schema.sql in the Supabase SQL Editor.
3. In Project Settings → API, copy the Project URL and anon/public key.
4. Replace YOUR_SUPABASE_PROJECT_URL and YOUR_SUPABASE_ANON_KEY in app.js. Never use a service-role key in browser code.
5. In Authentication → URL Configuration, set Site URL to https://morajabi.me and add https://morajabi.me/reading/ as a Redirect URL.
6. Enable email OTP/magic-link sign-in. Disable public signups after creating your own account if you want invite-only access.

The interface includes private book shelves, page progress, session notes, ratings, annual goal, monthly reading activity, Open Library lookup, CSV export and JSON backup. Existing website files and global styles are not changed.