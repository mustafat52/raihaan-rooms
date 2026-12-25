import { NextResponse } from "next/server";
import { getPublicData } from "@/lib/public-data";

export const dynamic = "force-dynamic";

// What the budget planner needs: public rooms, prices and which rooms are taken (no guest details).
export async function GET() {
  try {
    return NextResponse.json(await getPublicData(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
