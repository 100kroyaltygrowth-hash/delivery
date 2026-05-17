# Cafe Delivery — Multi-Portal Ordering System

React + Vite + TypeScript + Tailwind + shadcn-style components. Three portals share one Firebase Realtime Database. Stripe Checkout is integrated via a Netlify serverless function.

## Portals

| Route       | Purpose                                                                            |
| ----------- | ---------------------------------------------------------------------------------- |
| `/delivery` | Multi-step customer ordering wizard (individual & group/host)                      |
| `/admin`    | Mock-auth admin: menu CRUD, logistics, group link generator (`?group=...`)         |
| `/queue`    | Real-time KDS with card & list views, ingredient-level checkoff, and CSV export    |

## Setup

```bash
npm install
cp .env.example .env.local
# fill in Firebase + CRM webhook values
npm run dev
```

If Firebase env vars are missing the app falls back to in-memory seed data so the UI is still navigable.

## Firebase Realtime Database schema

```
/categories/{id}       Category
/recipes/{id}          MenuItem
/workplaces/{id}       Workplace
/settings              Settings (singleton)
/groupLinks/{id}       GroupLink
/orders/{id}           Order
```

Open security rules during development:

```json
{
  "rules": { ".read": true, ".write": true }
}
```

## Stripe via Netlify Functions

The function lives at `netlify/functions/create-checkout.mjs` and is invoked from the delivery portal at `/.netlify/functions/create-checkout`. It creates a Checkout Session and returns the redirect URL. Configure these env vars in Netlify:

- `STRIPE_SECRET_KEY` (required)
- `STRIPE_SUCCESS_URL` (optional — defaults to `<origin>/delivery?status=success`)
- `STRIPE_CANCEL_URL` (optional — defaults to `<origin>/delivery?status=cancel`)

For local Stripe testing run `netlify dev` instead of `npm run dev`.

## CRM webhook

Set `VITE_CRM_WEBHOOK_URL` to your CRM's inbound URL. The delivery portal fires:

- `event: "lead.captured"` when the customer completes step 1
- `event: "order.placed"` when the customer places an order

Each payload includes the lead (name, email, phone) and a `context` object with order metadata.

## Admin auth

Mock auth via a single password (sessionStorage). Override the default by setting `VITE_ADMIN_PASSWORD`.
