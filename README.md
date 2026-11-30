# Ralvana Social

The social media planner at **social.ralvana.com**: the public site (home, features, pricing, sign-up)
and the app at **/dashboard**. A Ralvana product, using one Ralvana account for every product.

Next.js 16 (App Router) + React 19, plain CSS (eSkillsfy style in Ralvana Prism colours).
All data comes from [ralvana-backend](https://github.com/khnwaseem/ralvana-backend).

## Run

```bash
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:4000
npm install
npm run dev                  # http://localhost:3002
```

The backend must allow this origin (it does for localhost:3002 in development).

## Pages

| Path | What it does |
|---|---|
| `/` | Home: hero, networks, how it works, Personal / Business / Enterprise, FAQ |
| `/features` | Feature groups: plan, publish, team, improve |
| `/pricing` | Live prices from `GET /pricing/social` in INR, USD, AED or EUR; month calculator; Enterprise "Talk to sales" form (`POST /enterprise/requests`) |
| `/signup` | Ralvana account + Social workspace, Personal or Business, currency suggested from location |
| `/login` | Sign in (shared `ralvana_session` cookie on `.ralvana.com`) |
| `/dashboard` | This month's usage and cap (`GET /workspaces/:id/usage`); Enterprise workspaces see their contract |
| `/dashboard/settings` | Account type (Personal ↔ Business; Enterprise via sales), currency until first payment, spending cap, team roles |
| `/dashboard/calendar`, `compose`, `queue`, `analytics` | Scaffolds until network connections (OAuth) land |

## Account types

- **Personal** and **Business** are self-serve. Switching gives the new free allowance now and the new rates from next month.
- **Enterprise** is a signed contract set up in the admin panel. Its workspaces show contract usage and have no cap; sign-ups on the company's verified email domain join its workspace as viewers.

Prices are never in this code: they come from the versioned price book the team edits in ralvana-admin.

## Google Tag Manager

Every page loads the Google Tag Manager container (default `GTM-K4QBCB8K`) from
`src/components/GoogleTagManager.tsx`, rendered in `src/app/layout.tsx`: `<GoogleTagManager />` in
`<head>` and `<GoogleTagManagerNoScript />` first in `<body>`. The ID is set in Admin → Integrations →
Google Tag Manager and read from `GET /api/v1/site/tags` every 10 minutes; the default is used if the
API can't be reached. **Every Ralvana product site must include this same file**; when you start a new
product subdomain, copy it and add the two lines to the root layout. The admin panel never loads it.
See ralvana-backend DEPLOY.md, "Google Tag Manager on every Ralvana site".

## Deploy

Cloud Run service `ralvana-social` in asia-south1, deployed from `main` with the `Dockerfile` (connected in the Cloud Run console). `NEXT_PUBLIC_API_URL` defaults to `https://api.ralvana.com` at build time. The full guide for all four apps, domains included, is [DEPLOY.md in ralvana-backend](https://github.com/khnwaseem/ralvana-backend/blob/main/DEPLOY.md).
