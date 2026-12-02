// Records a waitlist entry and sends the "you're on the list" confirmation (via Resend).
// Deploy:  supabase functions deploy waitlist --no-verify-jwt
// Secrets: SB_SECRET_KEY (your sb_secret_... key — required on new-API-key projects),
//          RESEND_API_KEY, WELCOME_FROM="Loci <info@locitracker.com>", SITE_URL=https://locitracker.com
import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN") ?? "*";

const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

// Public signup counter: starts at the base and counts real joins from launch on
// (rows older than COUNT_SINCE are internal test entries and don't count).
const WAITLIST_COUNTER_BASE = 1310;
const COUNT_SINCE = "2026-12-01T00:00:00Z";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function confirmationHtml(rawName: string, rawProduct: string, siteUrl: string) {
  const name = escapeHtml(rawName);
  const product = escapeHtml(rawProduct === "loci-tag" ? "Loci" : rawProduct);
  const greeting = name ? `You&rsquo;re on the list, ${name}.` : "You&rsquo;re on the list.";
  const productLine = product && product !== "Waitlist"
    ? `We&rsquo;ve noted your interest in the <strong style="color:#f5f0e8;">${product}</strong>. `
    : "";
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#071018;font-family:'Helvetica Neue',Arial,sans-serif;">
  <div style="max-width:560px;margin:0 auto;padding:48px 28px;color:#f5f0e8;">
    <img src="${siteUrl}/loci-logo-white.png" alt="LOCI" width="96" style="display:block;width:96px;height:auto;margin:0;" />
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:34px;line-height:1.15;margin:18px 0 0;color:#f5f0e8;">
      ${greeting}
    </h1>
    <p style="font-size:15px;line-height:1.7;color:#c8ccd4;margin:18px 0 0;">
      ${productLine}You&rsquo;ll be the first to hear when the first Loci drop opens &mdash;
      early access, launch pricing, and limited accessories before anyone else.
      Loci is the world&rsquo;s first sticker tracker: under 1.5&nbsp;mm thick,
      with 22 months of battery life. Stick it on, and find anything.
    </p>
    <a href="${siteUrl}/features" style="display:inline-block;margin:28px 0 0;background:#f5f0e8;color:#11385b;text-decoration:none;font-size:13px;letter-spacing:1px;padding:14px 26px;border-radius:6px;font-weight:600;">
      SEE WHY LOCI
    </a>
    <p style="font-size:12px;line-height:1.6;color:#6b7683;margin:36px 0 0;border-top:1px solid #152a3d;padding-top:18px;">
      You are receiving this one-time email because this address joined the Loci waitlist.
      If this wasn&rsquo;t you, you can ignore this email, or reply &ldquo;unsubscribe&rdquo;
      and we will remove the address. Questions? Write to
      <a href="mailto:info@locitracker.com" style="color:#9aa6b2;">info@locitracker.com</a>.<br />
      &copy; 2026 Loci &mdash; the world&rsquo;s first sticker tracker.
    </p>
  </div>
</body></html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  // GET -> the public waitlist counter.
  if (req.method === "GET") {
    const counterKey =
      Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!counterKey) return json({ error: "server key not configured" }, 500);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, counterKey);
    const { count, error } = await sb
      .from("preorders")
      .select("id", { count: "exact", head: true })
      .gte("created_at", COUNT_SINCE);
    if (error) {
      console.error("waitlist count failed:", error.message);
      return json({ error: "count failed" }, 500);
    }
    return json({ count: WAITLIST_COUNTER_BASE + (count ?? 0) });
  }

  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  let name = "", email = "", product = "", debug = false;
  try {
    const body = await req.json();
    name = String(body.name ?? "").replace(/[\r\n\t\u0000-\u001f]/g, " ").trim().slice(0, 120);
    email = String(body.email ?? "").trim().toLowerCase();
    product = String(body.product ?? "").replace(/[\r\n\t\u0000-\u001f]/g, " ").trim().slice(0, 120);
    debug = body.debug === true;
  } catch {
    return json({ error: "invalid body" }, 400);
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return json({ error: "valid email required" }, 400);
  }

  const secretKey =
    Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!secretKey) return json({ error: "server key not configured" }, 500);
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, secretKey);

  // Global throttle: cap join volume so the endpoint cannot be used to
  // flood the table or burn the email quota.
  const minuteAgo = new Date(Date.now() - 60_000).toISOString();
  const { count: recent } = await supabase
    .from("preorders")
    .select("email", { count: "exact", head: true })
    .gte("created_at", minuteAgo);
  if ((recent ?? 0) > 30) {
    return json({ error: "too many joins right now, try again shortly" }, 429);
  }

  const { data: existing, error: selectError } = await supabase
    .from("preorders")
    .select("id, confirmation_email_sent_at")
    .eq("email", email)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (selectError) {
    console.error("waitlist lookup failed:", selectError.message);
    return json({ error: "lookup failed" }, 500);
  }

  const created = !existing;
  let rowId = existing?.id ?? crypto.randomUUID();
  if (created) {
    const { error: insertError } = await supabase.from("preorders").insert({
      id: rowId,
      name: name || "Waitlist",
      email,
      product: product || "Waitlist",
    });
    if (insertError) {
      console.error("waitlist insert failed:", insertError.message);
      return json({ error: "insert failed" }, 500);
    }
  }

  // Send the confirmation only once per address, and only if Resend is configured.
  let emailSent = false;
  let sendError: string | null = null;
  const alreadyConfirmed = Boolean(existing?.confirmation_email_sent_at);
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!resendKey) sendError = "RESEND_API_KEY not set";
  else if (alreadyConfirmed) sendError = "already confirmed";
  if (!alreadyConfirmed && resendKey) {
    const siteUrl = Deno.env.get("SITE_URL") ?? "https://locitracker.com";
    const from = Deno.env.get("WELCOME_FROM") ?? "Loci <onboarding@resend.dev>";
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [email],
        reply_to: Deno.env.get("REPLY_TO") ?? "info@locitracker.com",
        subject: "You're on the list — Loci",
        html: confirmationHtml(name, product, siteUrl),
      }),
    });
    emailSent = response.ok;
    if (!emailSent) {
      sendError = `resend ${response.status}: ${(await response.text()).slice(0, 300)}`;
      console.error("waitlist confirmation send failed:", sendError);
    } else {
      await supabase
        .from("preorders")
        .update({ confirmation_email_sent_at: new Date().toISOString() })
        .eq("id", rowId);
    }
  }

  return json(
    debug
      ? { ok: true, created, emailSent, sendError, from: Deno.env.get("WELCOME_FROM") ?? null, v: 2 }
      : { ok: true, created, emailSent, v: 2 },
  );
});
