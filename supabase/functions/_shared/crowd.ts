// Shared pieces for the community-finding functions (tag-claim,
// crowd-fetch, crowd-attest, crowd-report). Design: loci-app/docs/
// crowd-network-design.md. Nothing here ever sees a tag's master key K
// or a location: the server handles serial HMACs, credential hashes,
// rotating ids and ciphertext only.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

/** Service-role client plus the signed-in user, or an HttpError. */
export async function requireUser(req: Request): Promise<{ admin: SupabaseClient; userId: string }> {
  const url = Deno.env.get("SUPABASE_URL");
  const secretKey = Deno.env.get("SB_SECRET_KEY");
  if (!url || !secretKey) throw new HttpError(500, "Server not configured");
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) throw new HttpError(401, "Not signed in");
  const admin = createClient(url, secretKey, { auth: { persistSession: false } });
  const { data, error } = await admin.auth.getUser(jwt);
  if (error || !data.user) throw new HttpError(401, "Not signed in");
  return { admin, userId: data.user.id };
}

/** Standard handler wrapper: CORS, POST only, JSON errors. */
export function serve(handler: (req: Request) => Promise<Response>): void {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    try {
      return await handler(req);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
      console.error(e);
      return json({ error: "Internal error" }, 500);
    }
  });
}

export async function readBody<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "Body must be JSON");
  }
}

// ---- bytes ----------------------------------------------------------

export function fromBase64(s: unknown, expectedLen?: number, what = "value"): Uint8Array {
  if (typeof s !== "string") throw new HttpError(400, `${what} must be base64`);
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  } catch {
    throw new HttpError(400, `${what} must be base64`);
  }
  if (expectedLen !== undefined && bytes.length !== expectedLen) {
    throw new HttpError(400, `${what} must be ${expectedLen} bytes`);
  }
  return bytes;
}

export function toBase64(b: Uint8Array): string {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
}

/** PostgREST bytea literal (`\xdeadbeef`). */
export function toHexLiteral(b: Uint8Array): string {
  return "\\x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

/** Parse the `\xdeadbeef` form PostgREST returns for bytea. */
export function fromHexLiteral(s: string): Uint8Array {
  const hex = s.startsWith("\\x") ? s.slice(2) : s;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", data as BufferSource));
}

/** HMAC-SHA256(server pepper, serial). The pepper is a function secret. */
export async function serialHmac(serial: string): Promise<Uint8Array> {
  const pepper = Deno.env.get("CROWD_PEPPER");
  if (!pepper || pepper.length < 32) throw new HttpError(500, "Server not configured (CROWD_PEPPER)");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(serial)));
}

/** Serials are printed; accept what a human might type. */
export function normalizeSerial(raw: unknown): string {
  if (typeof raw !== "string") throw new HttpError(400, "serial required");
  const s = raw.trim().toUpperCase().replace(/[\s_]+/g, "-");
  if (!/^[A-Z0-9-]{6,32}$/.test(s)) throw new HttpError(400, "serial format");
  return s;
}
