# Stripe Integration — Remaining Steps

Integration type: **Embedded form** (Checkout Studio `custom_embedded_web_0001`, `ui_mode: "form"`, API version `2026-03-25.dahlia`).

Server: [supabase/functions/checkout/index.ts](supabase/functions/checkout/index.ts) (Supabase edge function, raw Stripe REST calls — Scenario A, existing call updated in place).
Client: [src/pages/PreOrderPage.jsx](src/pages/PreOrderPage.jsx) (embedded form via `stripe.initCheckoutFormSdk`), Stripe.js loaded in [index.html](index.html).

## Values to Replace

The following values are placeholders and must be updated before the embedded form can render.

**Files containing placeholders:**
- [.env.local](.env.local) (gitignored — also set the same variable in Vercel project settings for the deployed site)

| Field | Current Value | What to Set |
|-------|--------------|-------------|
| VITE_STRIPE_PUBLISHABLE_KEY | *(empty)* | Your publishable key (`pk_test_...` now, `pk_live_...` at launch) from https://dashboard.stripe.com/test/apikeys. Vite requires the `VITE_` prefix for browser-visible variables; set it in `.env.local` locally **and** in Vercel → Project → Settings → Environment Variables. |
| STRIPE_SECRET_KEY (Supabase secret) | `sk_test_...` (set) | Already set to your test key via `supabase secrets set`. Swap to `sk_live_...` when going live. Never give this the `VITE_` prefix. |

Note on `mode` and `line_items` (sample_only fields): your existing call already uses real values — `mode: "payment"` and inline `price_data` (USD 25.00/tag) — so they were kept as-is. If you later create a Product/Price in the Dashboard, you can swap `price_data` for a `price: price_...` reference, but it is not required.

## Configured Parameters

These parameters were configured in Checkout Studio and are already set correctly.

**Files containing these parameters:**
- [supabase/functions/checkout/index.ts](supabase/functions/checkout/index.ts)

| Parameter | Value |
|-----------|-------|
| ui_mode | form |
| integration_identifier | custom_embedded_web_0001 |
| billing_address_collection | auto |
| phone_number_collection | { enabled: false } |
| automatic_tax | { enabled: true } |
| submit_type | auto |
| shipping_address_collection | { allowed_countries: [CA, US] } |
| name_collection | { individual: { enabled: true } } |

`payment_method_collection` was omitted because `mode` is `"payment"` (it only applies to subscriptions).

## Setup

1. **Publishable key** — fill `VITE_STRIPE_PUBLISHABLE_KEY` in `.env.local` and in Vercel env vars (see above), then redeploy the site.
2. **Automatic tax** — Stripe refuses tax-enabled sessions until a head-office address is set: https://dashboard.stripe.com/test/settings/tax (and the same in live mode). Until then the function automatically retries without tax so checkout still works; once the address is set, tax starts applying on its own.
3. **Secrets already in place** — `STRIPE_SECRET_KEY` (test) is set on the Supabase project; the `checkout` function is deployed with `--no-verify-jwt`.

## How It Works

1. The reserve page (`/waitlist`) loads stock via `GET /functions/v1/checkout` → "N of 200 left".
2. "Pre-order n for $X" → `POST /functions/v1/checkout {quantity}` → the function enforces the 200-unit cap (paid + 1-hour pending holds), creates a Checkout Session (`ui_mode: "form"`), records a pending `reservations` row, and returns `{ clientSecret }`.
3. The page mounts the embedded Stripe form (`initCheckoutFormSdk` → `createForm` → `loadActions`/`confirm`) in place — the buyer pays without leaving the site. Stripe collects name, email, shipping address (CA/US) and card.
4. On success Stripe redirects to `/waitlist?reserved=1&session_id=...`; the page calls the function's `confirm` action, which verifies the session server-side and marks the reservation `paid`.

## Test Cards (test mode)

| Card | Result |
|------|--------|
| 4242 4242 4242 4242 | Succeeds |
| 4000 0000 0000 9995 | Declined (insufficient funds) |
| 4000 0025 0000 3155 | Requires 3-D Secure challenge |

Any future expiry, any CVC, any postal code.

## Next Steps

- Add the publishable key (the only blocker for the embedded form rendering).
- Set the head-office address to activate automatic tax.
- When ready for real money: activate the Stripe account, swap `STRIPE_SECRET_KEY` to `sk_live_...` and `VITE_STRIPE_PUBLISHABLE_KEY` to `pk_live_...`.
- Optional hardening: a `checkout.session.completed` webhook (`STRIPE_WEBHOOK_SECRET`) as a second confirmation path; fulfillment/order-tracking emails for paid reservations (Resend is already wired).
- Reservations live in the Supabase `reservations` table; Stripe Dashboard is the source of truth for payments.

## Resources

- https://support.stripe.com
- https://docs.stripe.com/mcp
