// crowd-attest: registers the finder device that will post reports.
//   POST { key_id?, attestation? } → { ok: true, key_id, mode }
// Full mode (paid Apple developer account): key_id is the App Attest key
// id and `attestation` the CBOR attestation object, verified against
// Apple's root before the row is created. Interim mode (today): no App
// Attest is available, so the device id is 'user:' + the signed-in uid,
// and trust rests on Supabase Auth plus the per-device quotas. The
// design doc records this as the accepted weaker interim.
// Deploy:  supabase functions deploy crowd-attest    (Verify JWT ON)
// Secrets: SB_SECRET_KEY, CROWD_ATTEST_MODE=interim|appattest (default interim)
import { HttpError, json, readBody, requireUser, serve } from "../_shared/crowd.ts";

interface Body {
  key_id?: string;
  attestation?: string;
}

serve(async (req) => {
  const { admin, userId } = await requireUser(req);
  const body = await readBody<Body>(req);
  const mode = Deno.env.get("CROWD_ATTEST_MODE") === "appattest" ? "appattest" : "interim";

  let keyId: string;
  if (mode === "interim") {
    keyId = `user:${userId}`;
  } else {
    // TODO(appattest): verify body.attestation (CBOR) against Apple's
    // App Attest root, check the RP ID hash for the bundle id, and bind
    // body.key_id to the credential's public key. Until then refuse.
    if (!body.key_id || !body.attestation) throw new HttpError(400, "key_id and attestation required");
    throw new HttpError(501, "App Attest verification not enabled yet");
  }

  const { error } = await admin
    .from("crowd_devices")
    .upsert({ key_id: keyId, user_id: userId }, { onConflict: "key_id" });
  if (error) throw new HttpError(500, error.message);
  return json({ ok: true, key_id: keyId, mode });
});
