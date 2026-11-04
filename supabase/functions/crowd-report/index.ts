// crowd-report: a finder uploads what it heard.
//   POST { key_id, assertion?, reports: [{ id, heard, payload }] } → { ok, accepted, dropped }
//   id      base64 of the 8-byte rotating id (derived from key_p, one-way)
//   heard   ISO time, rounded down to 5 minutes by the server
//   payload base64 of AES-GCM(key_p, location…), 48 bytes; never readable here
// Checks, in order: signed-in user; device registered (crowd-attest)
// and owned by this user; interim/App Attest assertion; per-device quota
// (atomic, in SQL); then the insert, where the database trigger drops
// stale buckets and over-cap ids silently. reporter_bucket is
// HMAC(pepper, key_id || day): rate-limit evidence without identity.
// Deploy:  supabase functions deploy crowd-report    (Verify JWT ON)
// Secrets: SB_SECRET_KEY, CROWD_PEPPER, CROWD_ATTEST_MODE
import {
  HttpError, fromBase64, json, readBody, requireUser, serve, toHexLiteral,
} from "../_shared/crowd.ts";

interface ReportIn {
  id?: string;
  heard?: string;
  payload?: string;
}
interface Body {
  key_id?: string;
  assertion?: string;
  reports?: ReportIn[];
}

const MAX_BATCH = 50;
const PAYLOAD_LEN = 48;

async function reporterBucket(keyId: string, day: string): Promise<string> {
  const pepper = Deno.env.get("CROWD_PEPPER");
  if (!pepper || pepper.length < 32) throw new HttpError(500, "Server not configured (CROWD_PEPPER)");
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(pepper), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${keyId}|${day}`));
  return toHexLiteral(new Uint8Array(mac));
}

function floorTo5Min(iso: unknown): Date {
  if (typeof iso !== "string") throw new HttpError(400, "heard must be an ISO time");
  const t = Date.parse(iso);
  if (Number.isNaN(t)) throw new HttpError(400, "heard must be an ISO time");
  return new Date(Math.floor(t / 300000) * 300000);
}

serve(async (req) => {
  const { admin, userId } = await requireUser(req);
  const body = await readBody<Body>(req);
  const mode = Deno.env.get("CROWD_ATTEST_MODE") === "appattest" ? "appattest" : "interim";

  if (typeof body.key_id !== "string") throw new HttpError(400, "key_id required");
  if (!Array.isArray(body.reports) || body.reports.length === 0 || body.reports.length > MAX_BATCH) {
    throw new HttpError(400, `reports must have 1..${MAX_BATCH} entries`);
  }

  // Device must be registered and belong to the caller.
  const { data: dev } = await admin
    .from("crowd_devices").select("key_id, user_id").eq("key_id", body.key_id).maybeSingle();
  if (!dev || dev.user_id !== userId) throw new HttpError(403, "Device not registered", "not_attested");
  if (mode === "interim") {
    if (body.key_id !== `user:${userId}`) throw new HttpError(403, "Device not registered", "not_attested");
  } else {
    // TODO(appattest): verify body.assertion over sha256(request body)
    // with the stored public key and a monotonically increasing counter.
    throw new HttpError(501, "App Attest verification not enabled yet");
  }

  // Validate shape before spending quota.
  const rows = body.reports.map((r) => ({
    tag_epoch_id: toHexLiteral(fromBase64(r.id, 8, "id")),
    heard_bucket: floorTo5Min(r.heard).toISOString(),
    payload: toHexLiteral(fromBase64(r.payload, PAYLOAD_LEN, "payload")),
  }));

  const { data: allowed, error: qErr } = await admin.rpc("crowd_take_quota", {
    p_key_id: body.key_id, p_n: rows.length,
  });
  if (qErr) throw new HttpError(500, qErr.message);
  if (!allowed) throw new HttpError(429, "Report quota exceeded", "rate_limited");

  const day = new Date().toISOString().slice(0, 10);
  const bucket = await reporterBucket(body.key_id, day);
  const { data: inserted, error } = await admin
    .from("crowd_reports")
    .insert(rows.map((r) => ({ ...r, reporter_bucket: bucket })))
    .select("id");
  if (error) throw new HttpError(500, error.message);

  const accepted = inserted?.length ?? 0;
  return json({ ok: true, accepted, dropped: rows.length - accepted });
});
