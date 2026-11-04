// crowd-fetch: the owner's read path for community sightings.
//   POST { q, ids: [base64 × ≤300] } → { rows: [{ id, heard, payload }] }
// ids are 8-byte rotating ids the owner computed from K; q is the tag's
// query credential (see tag-claim). The database function checks that
// sha256(q) belongs to a claim owned by the caller, enforces one call
// per user per minute, and returns the last 7 days of ciphertext. The
// server never decrypts: the payload key only exists on the owner's
// phone.
// Deploy:  supabase functions deploy crowd-fetch     (Verify JWT ON)
// Secrets: SB_SECRET_KEY
import {
  HttpError, fromBase64, fromHexLiteral, json, readBody, requireUser, serve, toBase64, toHexLiteral,
} from "../_shared/crowd.ts";

interface Body {
  q?: string;
  ids?: unknown;
}

serve(async (req) => {
  const { admin, userId } = await requireUser(req);
  const body = await readBody<Body>(req);
  const q = fromBase64(body.q, 32, "q");
  if (!Array.isArray(body.ids) || body.ids.length === 0 || body.ids.length > 300) {
    throw new HttpError(400, "ids must have 1..300 entries");
  }
  const ids = body.ids.map((s) => toHexLiteral(fromBase64(s, 8, "id")));

  const { data, error } = await admin.rpc("crowd_fetch_rows", {
    p_user: userId,
    p_cred: toHexLiteral(q),
    p_ids: ids,
  });
  if (error) {
    // Errors raised inside the SQL function carry their errcode.
    if (error.code === "42501") throw new HttpError(403, "No claim matches this credential", "no_claim");
    if (error.code === "53400") throw new HttpError(429, "One fetch per minute", "rate_limited");
    if (error.code === "22023") throw new HttpError(400, error.message);
    throw new HttpError(500, error.message);
  }

  const rows = (data as { tag_epoch_id: string; heard_bucket: string; payload: string }[]).map((r) => ({
    id: toBase64(fromHexLiteral(r.tag_epoch_id)),
    heard: r.heard_bucket,
    payload: toBase64(fromHexLiteral(r.payload)),
  }));
  return json({ rows });
});
