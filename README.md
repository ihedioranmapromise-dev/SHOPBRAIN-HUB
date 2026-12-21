# ShopBrain Hub

Production ShopBrain — owner phone + desk accounting for high-stock shops.

**Demo (separate):** https://shopbrain-bice.vercel.app/

## Stack
- Next.js (App Router) + TypeScript + Tailwind
- Supabase (Auth + Postgres)

## Setup

1. Copy `.env.local.example` → `.env.local`
2. Fill Supabase URL + anon key
3. Run the SQL in `supabase/schema.sql` in the Supabase SQL Editor
4. `npm install && npm run dev`

## Step 1 scope (full core)
- Email + Google auth (no phone login)
- Shop profile + onboarding
- Staff accounts
- Products / stock
- Desk sales
- Day close + Approve the day
- Owner phone basics
