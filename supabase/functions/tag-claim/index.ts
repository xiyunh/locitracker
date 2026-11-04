// tag-claim: one owner per physical tag.
//   POST { action: "claim",   serial, q, tag_id? }  → { ok: true, claimed_at }
//   POST { action: "release", serial }              → { ok: true }
// q = base64 of Q = HMAC-SHA256(K, "loci-query"), computed on the phone
// from the master key on the liner. The server stores only sha256(Q);
// crowd-fetch later requires Q and checks it belongs to the caller's
// claim. A claim by another account is refused and counted so the owner
// can be told "someone tried to claim your tag".
// Deploy:  supabase functions deploy tag-claim      (Verify JWT ON)
// Secrets: SB_SECRET_KEY, CROWD_PEPPER (random, ≥32 chars, never rotated
//          casually: rotating it orphans every existing claim)
import {
  HttpError, fromBase64, json, normalizeSerial, readBody, requireUser, serialHmac, serve, sha256,
  toHexLiteral,
} from "../_shared/crowd.ts";

interface Body {
  action?: "claim" | "release";
  serial?: string;
  q?: string;
  tag_id?: string | null;
}

serve(async (req) => {
  const { admin, userId } = await requireUser(req);
  const body = await readBody<Body>(req);
  const serial = normalizeSerial(body.serial);
  const serialKey = toHexLiteral(await serialHmac(serial));

  if (body.action === "release") {
    const { error } = await admin.from("tag_claims").delete().eq("serial_hmac", serialKey).eq("user_id", userId);
    if (error) throw new HttpError(500, error.message);
    return json({ ok: true });
  }
  if (body.action !== "claim") throw new HttpError(400, "action must be claim or release");

  const q = fromBase64(body.q, 32, "q");
  const credHash = toHexLiteral(await sha256(q));

  // The tags row (if given) must be the caller's: the service role
  // bypasses RLS, so the check is explicit.
  let tagId: string | null = null;
  if (body.tag_id) {
    const { data: tag } = await admin.from("tags").select("id").eq("id", body.tag_id).eq("user_id", userId).maybeSingle();
    if (!tag) throw new HttpError(400, "tag_id is not yours");
    tagId = tag.id as string;
  }

  const { data: existing, error: selErr } = await admin
    .from("tag_claims")
    .select("user_id, claimed_at, claim_attempts")
    .eq("serial_hmac", serialKey)
    .maybeSingle();
  if (selErr) throw new HttpError(500, selErr.message);

  if (!existing) {
    const { data, error } = await admin
      .from("tag_claims")
      .insert({ serial_hmac: serialKey, user_id: userId, tag_id: tagId, query_cred_hash: credHash })
      .select("claimed_at")
      .single();
    if (error) {
      // Lost a race with another claim on the same serial.
      if (error.code === "23505") throw new HttpError(409, "This tag belongs to another account", "claimed");
      throw new HttpError(500, error.message);
    }
    return json({ ok: true, claimed_at: data.claimed_at });
  }

  if (existing.user_id === userId) {
    // Re-claim by the owner (reinstall, new phone): refresh the
    // credential hash and the tags link. Idempotent.
    const { error } = await admin
      .from("tag_claims")
      .update({ query_cred_hash: credHash, tag_id: tagId })
      .eq("serial_hmac", serialKey)
      .eq("user_id", userId);
    if (error) throw new HttpError(500, error.message);
    return json({ ok: true, claimed_at: existing.claimed_at });
  }

  // Someone else holds it. Count the attempt for the owner and refuse.
  await admin
    .from("tag_claims")
    .update({ claim_attempts: (existing.claim_attempts as number) + 1, last_attempt_at: new Date().toISOString() })
    .eq("serial_hmac", serialKey);
  throw new HttpError(409, "This tag belongs to another account", "claimed");
});
