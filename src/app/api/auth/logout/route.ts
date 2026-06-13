import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";

export const runtime = "nodejs";

export async function POST() {
  const session = await getMarkSession();
  session.destroy();
  return NextResponse.json({ ok: true });
}
