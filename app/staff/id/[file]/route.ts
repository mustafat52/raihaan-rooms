import { isStaff } from "@/lib/auth";
import { idPhotoResponse } from "@/lib/id-storage";

export const dynamic = "force-dynamic";

// ID photos are private: only a signed-in staff member can open them.
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  if (!(await isStaff())) return new Response("Sign in first", { status: 401 });
  return idPhotoResponse((await ctx.params).file);
}
