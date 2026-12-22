import { isAdmin } from "@/lib/auth";
import { idPhotoResponse } from "@/lib/id-storage";

export const dynamic = "force-dynamic";

// The owner can open ID photos too, from the booking page.
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  if (!(await isAdmin())) return new Response("Sign in first", { status: 401 });
  return idPhotoResponse((await ctx.params).file);
}
