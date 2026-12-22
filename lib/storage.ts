import { promises as fs } from "node:fs";
import path from "node:path";

// Room photos the owner uploads. On Supabase they go into a public Storage bucket.
// Without Supabase (local development) they are kept in .data/uploads and served by /uploads/[file].
const BUCKET = "room-photos";
const supaUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
const supaKey = process.env.SUPABASE_SERVICE_KEY;
const useSupabase = Boolean(supaUrl && supaKey);
const LOCAL_DIR = path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "uploads");
const PUBLIC_PREFIX = useSupabase ? `${supaUrl}/storage/v1/object/public/${BUCKET}/` : "";

export const TYPES: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };
export const MIME_BY_EXT: Record<string, string> = { webp: "image/webp", jpg: "image/jpeg", png: "image/png" };

/** Checks the first bytes, so a renamed file is not accepted as a photo. */
export function sniff(b: Buffer): "webp" | "jpg" | "png" | null {
  if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 8 && b.toString("hex", 0, 8) === "89504e470d0a1a0a") return "png";
  return null;
}

let bucketReady = false;
async function ensureBucket() {
  if (bucketReady || !useSupabase) return;
  const res = await fetch(`${supaUrl}/storage/v1/bucket`, {
    method: "POST",
    headers: { apikey: supaKey!, Authorization: `Bearer ${supaKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
  });
  // 400/409 means it already exists, which is fine.
  if (!res.ok && res.status !== 400 && res.status !== 409) throw new Error(`Storage error ${res.status}`);
  bucketReady = true;
}

/** Saves one photo and returns the address the website should use for it. */
export async function savePhoto(roomId: string, bytes: Buffer, ext: string): Promise<string> {
  const name = `${roomId}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${ext}`;
  if (useSupabase) {
    await ensureBucket();
    const res = await fetch(`${supaUrl}/storage/v1/object/${BUCKET}/${name}`, {
      method: "POST",
      headers: { apikey: supaKey!, Authorization: `Bearer ${supaKey}`, "Content-Type": MIME_BY_EXT[ext], "Cache-Control": "31536000" },
      body: new Uint8Array(bytes),
    });
    if (!res.ok) throw new Error(`Could not store the photo (${res.status}). ${(await res.text()).slice(0, 120)}`);
    return PUBLIC_PREFIX + name;
  }
  await fs.mkdir(LOCAL_DIR, { recursive: true });
  await fs.writeFile(path.join(LOCAL_DIR, name), bytes);
  return `/uploads/${name}`;
}

/** True for photos the owner uploaded (as opposed to the ones shipped inside /public/rooms). */
export const isUploaded = (url: string) => url.startsWith("/uploads/") || (!!PUBLIC_PREFIX && url.startsWith(PUBLIC_PREFIX));

/** Only addresses the site itself produced may be saved as a room photo. */
export function isAllowedPhoto(url: string) {
  if (url.includes("..") || url.length > 300) return false;
  return /^\/rooms\/[\w .-]+\.(webp|jpg|jpeg|png)$/i.test(url) || /^\/uploads\/[\w.-]+$/.test(url) || (!!PUBLIC_PREFIX && url.startsWith(PUBLIC_PREFIX) && /^[\w.-]+$/.test(url.slice(PUBLIC_PREFIX.length)));
}

export async function deletePhoto(url: string) {
  try {
    if (url.startsWith("/uploads/")) {
      const f = url.slice("/uploads/".length);
      if (/^[\w.-]+$/.test(f)) await fs.unlink(path.join(LOCAL_DIR, f));
    } else if (PUBLIC_PREFIX && url.startsWith(PUBLIC_PREFIX)) {
      await fetch(`${supaUrl}/storage/v1/object/${BUCKET}/${url.slice(PUBLIC_PREFIX.length)}`, {
        method: "DELETE",
        headers: { apikey: supaKey!, Authorization: `Bearer ${supaKey}` },
      });
    }
  } catch {
    // A file that is already gone is not a problem.
  }
}

export async function readLocal(file: string): Promise<Buffer | null> {
  if (!/^[\w.-]+$/.test(file)) return null;
  try {
    return await fs.readFile(path.join(LOCAL_DIR, file));
  } catch {
    return null;
  }
}
