// First-drop reservations: stock status + Stripe Checkout.
// Deploy:  supabase functions deploy checkout --no-verify-jwt
// Secrets: SB_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY), STRIPE_SECRET_KEY,
//          SITE_URL=https://locitracker.com
//
//   GET  /checkout                     -> { total, remaining, priceUsd, maxPerPerson }
//   POST /checkout {quantity, email?}  -> { clientSecret }  (embedded Checkout form, ui_mode "form")
//   POST /checkout {action:"confirm", sessionId} -> { status, quantity }
//
// Inventory: 200 units. remaining = 200 - paid - pending holds younger than 1h,
// so a checkout in progress briefly holds its units without needing a webhook.
import { createClient } from "npm:@supabase/supabase-js@2";

const TOTAL_UNITS = 200; // public batch size (display only)
const HARD_CAP = 4000; // real stop — orders keep working past the displayed 200
const MIN_REMAINING_SHOWN = 4; // display floor: never reads sold out, stepper still allows max 4
const PRICE_CENTS = 2500;
const MAX_PER_PERSON = 4;

const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN") ?? "*";

const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function supabaseClient() {
  const secretKey =
    Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!secretKey) return null;
  return createClient(Deno.env.get("SUPABASE_URL")!, secretKey);
}

async function unitsTaken(supabase: ReturnType<typeof createClient>) {
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { data, error } = await supabase
    .from("reservations")
    .select("quantity, status, created_at")
    .or(`status.eq.paid,and(status.eq.pending,created_at.gte.${hourAgo})`);
  if (error) throw new Error(error.message);
  return (data ?? []).reduce((sum, row) => sum + (row.quantity ?? 0), 0);
}

const STRIPE_API_VERSION = "2026-03-25.dahlia";

async function stripe(path: string, params: Record<string, string>, key: string) {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Stripe-Version": STRIPE_API_VERSION,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(params),
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body?.error?.message ?? `stripe ${response.status}`);
  }
  return body;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = supabaseClient();
  if (!supabase) return json({ error: "server key not configured" }, 500);

  if (req.method === "GET") {
    // Account activation probe: GET ?account=1 -> is the Stripe account live-ready?
    if (new URL(req.url).searchParams.get("account") === "1") {
      const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
      if (!stripeKey) return json({ error: "payments not configured" }, 503);
      try {
        const response = await fetch("https://api.stripe.com/v1/account", {
          headers: { Authorization: `Bearer ${stripeKey}`, "Stripe-Version": STRIPE_API_VERSION },
        });
        const account = await response.json();
        if (!response.ok) throw new Error(account?.error?.message ?? "account lookup failed");
        return json({
          keyMode: stripeKey.includes("_live_") || stripeKey.startsWith("sk_live") ? "live" : "test",
          detailsSubmitted: Boolean(account.details_submitted),
          chargesEnabled: Boolean(account.charges_enabled),
          payoutsEnabled: Boolean(account.payouts_enabled),
        });
      } catch (e) {
        console.error("account probe failed:", e);
        return json({ error: "account probe failed", detail: String(e?.message ?? e).slice(0, 200) }, 500);
      }
    }
    try {
      const taken = await unitsTaken(supabase);
      const remaining = taken >= TOTAL_UNITS - MIN_REMAINING_SHOWN
        ? MIN_REMAINING_SHOWN
        : TOTAL_UNITS - taken;
      return json({
        total: TOTAL_UNITS,
        remaining,
        priceUsd: PRICE_CENTS / 100,
        maxPerPerson: MAX_PER_PERSON,
        paymentsReady: Boolean(Deno.env.get("STRIPE_SECRET_KEY")),
      });
    } catch (e) {
      console.error("status failed:", e);
      return json({ error: "status failed" }, 500);
    }
  }

  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid body" }, 400);
  }

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  if (!stripeKey) return json({ error: "payments not configured" }, 503);

  // Return from Stripe: verify the session server-side and mark the row paid.
  if (body.action === "confirm") {
    const sessionId = String(body.sessionId ?? "");
    if (!/^cs_[a-zA-Z0-9_]+$/.test(sessionId)) return json({ error: "bad session id" }, 400);
    try {
      const response = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${sessionId}`,
        {
          headers: {
            Authorization: `Bearer ${stripeKey}`,
            "Stripe-Version": STRIPE_API_VERSION,
          },
        },
      );
      const session = await response.json();
      if (!response.ok) throw new Error(session?.error?.message ?? "lookup failed");
      if (session.payment_status === "paid") {
        const quantity = Number(session.metadata?.quantity ?? 0) || null;
        // Upsert so a paid session is recorded even if its pending row is gone.
        await supabase
          .from("reservations")
          .upsert({
            stripe_session_id: sessionId,
            status: "paid",
            quantity: quantity ?? 1,
            email: session.customer_details?.email ?? null,
            name: session.customer_details?.name ?? null,
            amount_total: session.amount_total ?? null,
            currency: session.currency ?? null,
            paid_at: new Date().toISOString(),
          }, { onConflict: "stripe_session_id" });
        return json({ status: "paid", quantity });
      }
      return json({ status: session.payment_status ?? "unknown" });
    } catch (e) {
      console.error("confirm failed:", e);
      return json({ error: "confirm failed" }, 500);
    }
  }

  // Create a Checkout Session.
  const quantity = Math.floor(Number(body.quantity ?? 0));
  if (!Number.isFinite(quantity) || quantity < 1 || quantity > MAX_PER_PERSON) {
    return json({ error: `quantity must be 1-${MAX_PER_PERSON}` }, 400);
  }
  const email = String(body.email ?? "").trim().toLowerCase();

  try {
    const taken = await unitsTaken(supabase);
    if (taken + quantity > HARD_CAP) {
      return json({ error: "sold out", remaining: 0 }, 409);
    }

    const siteUrl = (Deno.env.get("SITE_URL") ?? "https://locitracker.com").replace(/\/$/, "");
    // Checkout Studio config (custom_embedded_web_0001): embedded form, Dahlia API.
    const params: Record<string, string> = {
      mode: "payment",
      ui_mode: "form",
      integration_identifier: "custom_embedded_web_0001",
      billing_address_collection: "auto",
      "phone_number_collection[enabled]": "false",
      "automatic_tax[enabled]": "true",
      submit_type: "auto",
      "name_collection[individual][enabled]": "true",
      "name_collection[individual][optional]": "false",
      "shipping_address_collection[allowed_countries][0]": "CA",
      "shipping_address_collection[allowed_countries][1]": "US",
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": String(PRICE_CENTS),
      "line_items[0][price_data][product_data][name]": "Loci Sticker — first drop (alpha batch)",
      "line_items[0][price_data][product_data][description]":
        "Sticker-thin tracker, 40 x 40 mm, under 1.5 mm. Alpha-batch unit at the $25 alpha price; you'll get your tags once certification and production are complete.",
      "line_items[0][quantity]": String(quantity),
      "metadata[quantity]": String(quantity),
      return_url: `${siteUrl}/waitlist?reserved=1&session_id={CHECKOUT_SESSION_ID}`,
    };
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) params.customer_email = email;

    const session = await stripe("checkout/sessions", params, stripeKey);

    const { error: insertError } = await supabase.from("reservations").insert({
      stripe_session_id: session.id,
      email: email || null,
      quantity,
      status: "pending",
    });
    if (insertError) console.error("reservation insert failed:", insertError.message);

    return json({ clientSecret: session.client_secret });
  } catch (e) {
    console.error("checkout failed:", e);
    return json({ error: "checkout failed" }, 500);
  }
});
