import { MIME_BY_EXT, readLocal } from "@/lib/storage";

// Serves photos uploaded in local development (without Supabase). On Supabase the photos are served from Storage.
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const body = await readLocal(file);
  const type = MIME_BY_EXT[file.split(".").pop() ?? ""];
  if (!body || !type) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(body), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
}
