import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { timingSafeStringEqual } from "@/lib/password";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const appPassword = process.env.MARK_APP_PASSWORD;
  if (!appPassword) {
    return NextResponse.json(
      { error: "MARK_APP_PASSWORD is not configured" },
      { status: 500 },
    );
  }
  let body: { password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const password = body.password ?? "";
  if (!timingSafeStringEqual(password, appPassword)) {
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }
  const session = await getMarkSession();
  session.isLoggedIn = true;
  await session.save();
  return NextResponse.json({ ok: true });
}
