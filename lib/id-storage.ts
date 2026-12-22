import { promises as fs } from "node:fs";
import path from "node:path";
import { MIME_BY_EXT, sniff } from "./storage";

// ID proof photos. These are private: they are never given a public address.
// On Supabase they go into a PRIVATE bucket and are only read back through the signed-in staff/owner routes.
// Without Supabase (local development) they are kept in .data/ids.
const BUCKET = "guest-ids";
const supaUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
const supaKey = process.env.SUPABASE_SERVICE_KEY;
const useSupabase = Boolean(supaUrl && supaKey);
const LOCAL_DIR = path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "ids");
const KEY_RE = /^[a-z0-9]{12,40}\.(webp|jpg|png)$/;

export const isIdKey = (k: string) => KEY_RE.test(k);
export { sniff };

let bucketReady = false;
async function ensureBucket() {
  if (bucketReady || !useSupabase) return;
  const res = await fetch(`${supaUrl}/storage/v1/bucket`, {
    method: "POST",
    headers: { apikey: supaKey!, Authorization: `Bearer ${supaKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }),
  });
  if (!res.ok && res.status !== 400 && res.status !== 409) throw new Error(`Storage error ${res.status}`);
  bucketReady = true;
}

export async function saveIdPhoto(bytes: Buffer, ext: string): Promise<string> {
  const key = `${crypto.randomUUID().replace(/-/g, "")}.${ext}`;
  if (useSupabase) {
    await ensureBucket();
    const res = await fetch(`${supaUrl}/storage/v1/object/${BUCKET}/${key}`, {
      method: "POST",
      headers: { apikey: supaKey!, Authorization: `Bearer ${supaKey}`, "Content-Type": MIME_BY_EXT[ext] },
      body: new Uint8Array(bytes),
    });
    if (!res.ok) throw new Error(`Could not store the photo (${res.status}).`);
    return key;
  }
  await fs.mkdir(LOCAL_DIR, { recursive: true });
  await fs.writeFile(path.join(/*turbopackIgnore: true*/ LOCAL_DIR, key), bytes);
  return key;
}

export async function readIdPhoto(key: string): Promise<{ body: Buffer; type: string } | null> {
  if (!isIdKey(key)) return null;
  const type = MIME_BY_EXT[key.split(".").pop()!];
  try {
    if (useSupabase) {
      const res = await fetch(`${supaUrl}/storage/v1/object/${BUCKET}/${key}`, {
        headers: { apikey: supaKey!, Authorization: `Bearer ${supaKey}` },
      });
      if (!res.ok) return null;
      return { body: Buffer.from(await res.arrayBuffer()), type };
    }
    return { body: await fs.readFile(path.join(/*turbopackIgnore: true*/ LOCAL_DIR, key)), type };
  } catch {
    return null;
  }
}

export async function deleteIdPhoto(key: string) {
  if (!isIdKey(key)) return;
  try {
    if (useSupabase) {
      await fetch(`${supaUrl}/storage/v1/object/${BUCKET}/${key}`, {
        method: "DELETE",
        headers: { apikey: supaKey!, Authorization: `Bearer ${supaKey}` },
      });
    } else {
      await fs.unlink(path.join(/*turbopackIgnore: true*/ LOCAL_DIR, key));
    }
  } catch {
    // Already gone.
  }
}

/** Streams a stored ID photo. Callers must have checked the person is signed in. */
export async function idPhotoResponse(key: string) {
  const f = await readIdPhoto(key);
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(f.body), {
    headers: { "Content-Type": f.type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
