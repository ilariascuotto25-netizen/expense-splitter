# Splitzy: expense splitter

Add the people in your group, log who paid for what, and see the smallest set of payments that settles everyone up. Like Splitwise or Tricount. It works without an account (your data stays in your browser), and you can sign in to save your groups to the cloud and use them on any device.

## Features

- **Groups**: create one per trip, household, night out, dinner or anything else, each with its own people and currency
- **Home**: your groups, plus how many payments are still to settle; click the number to see them all
- Log expenses: who paid, what for, amount, date, and who it's split between (equal split)
- **Settle up**: the fewest payments needed to settle a group, with "Mark paid" to record each one
- Per-person balance bars and a full history, with delete and undo
- Example trip to try it out
- **Optional sign-in** with Google or an emailed link (no password): groups are saved to [Supabase](https://supabase.com) and synced across devices
- **Feedback** form (rating, topic, message, optional name and email) with validation, saved to a [Supabase](https://supabase.com) table
- **Admin page** (`#/admin`): totals plus create, read, update and delete for all feedback and saved groups, with search and filters, plus a Users list that only admins can see
- Light and dark mode (follows your system until you pick one)
- Responsive from phone to desktop, keyboard-friendly, honours reduced-motion settings

## Run it

```bash
npm install
npm run dev      # start a dev server at http://localhost:5173
npm test         # run the settle-up math tests
npm run build    # build for production into dist/
```

## Deploy

Every push to `main` builds the app and publishes it to GitHub Pages (`.github/workflows/deploy.yml`). In the repo's **Settings → Pages**, set **Source** to **GitHub Actions**.

## Database (Supabase)

Tables (the SQL is in `supabase/migrations/`):

- `groups`: one row per saved group (`owner_id`, `id`, `data` as JSON). Signed-in people sync their own groups; groups made on the admin page have no owner.
- `feedback`: everything sent through the feedback form.
- `profiles`: the display name and photo people set on their profile page (`#/profile`); they override Google's. It also holds `friends`: the names someone has added to their crews, which they can add, rename and remove from the **Your friends** card on the home page and pick in one tap when making a group or adding to a crew. Without signing in, the friends list stays in the browser. Photos live in the public `avatars` storage bucket, one folder per account, and people can only write to their own folder. The app crops and shrinks photos to 256×256 before uploading.
- `admins`: who counts as an admin. Admins see the Users list on the admin page (served by the admin-only `admin_users()` function) and an Admin badge on their Account page. Admins can make other people admins (or remove it) from the Users list, through the admin-only `admin_set_role()` function; nobody can change their own role, so there's always at least one admin.

**Who can change what.** Everyone can create, edit and delete their own groups (and their own profile); nobody else can change them except admins. The admin page at `#/admin` is open to view for the course demo: anyone with the link can see feedback (including emails people chose to leave) and groups, read-only. Only signed-in admins can add, edit or delete there, and only admins see the Users list. The database enforces all of this (see `supabase/migrations/20261214171129_admin_only_edits.sql`); to make the page private too, drop the policies whose names start with "Open admin: read".

The app reads the project URL and publishable key from environment variables (find both in Supabase under **Project Settings → API**):

```bash
cp .env.example .env.local   # then fill in VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
```

`.env.local` is ignored by git. For deploys, the same two variables are set in the GitHub repo (**Settings → Secrets and variables → Actions → Variables**) and in the Vercel project (**Settings → Environment Variables**). The publishable key is safe in the browser because row-level security decides what it can do. The service role key bypasses those rules, so it is never used in this app. Without the variables the app still runs; it just has no feedback sending or sign-in. For sign-in links to work, add the site's addresses under **Authentication → URL Configuration → Redirect URLs** in the Supabase dashboard.

## How the math works

All money is stored in whole cents, so there are no rounding errors. When a cost doesn't divide evenly, the leftover cents go to the first people in the split, so the shares always add up to the total. Settle-up matches the person who owes the most with the person who is owed the most, again and again, which needs at most *n − 1* payments for *n* people. See `src/lib/settle.ts`.

## Structure

```
src/
  App.tsx              state, routing, toasts
  components/          HomePage, NewEventPage, EventPage (a group), SettlePage and panels
  lib/
    settle.ts          balances and settle-up algorithm (+ settle.test.ts)
    events.ts          group types and helpers
    router.ts          hash routes (#/, #/new, #/settle, #/group/:id)
    format.ts          money and date formatting, amount parsing
    storage.ts         localStorage persistence and migration
    theme.ts           light/dark theme
    people.ts          avatar colours, IDs
    sample.ts          example data
  styles.css           design tokens and all styles
```

Built with React, TypeScript and Vite. Type: Manrope (headings), Inter (text and figures), DM Serif Display (logo only).

## Search and sharing

- **Canonical address:** `https://expense-splitter-gamma-puce.vercel.app/`. The GitHub Pages copy points search engines there, so the two aren't treated as duplicates.
- `index.html` has the title, description, link-preview tags (Open Graph and X/Twitter, with `public/og-image.png`, 1200×630) and structured data describing Splitzy as a free web app.
- `public/robots.txt` and `public/sitemap.xml` list the public pages; `public/manifest.webmanifest` and the icons let people add Splitzy to their phone's home screen.
- Each page sets its own browser-tab title (`titleFor` in `src/lib/router.ts`).
- After deploying, add the site to [Google Search Console](https://search.google.com/search-console) and submit the sitemap to get it indexed faster.
