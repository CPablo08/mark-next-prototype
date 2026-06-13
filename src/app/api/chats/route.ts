import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { getDb } from "@/db";
import { chatConversations } from "@/db/schema";
import { desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";

export const runtime = "nodejs";

const createBody = z.object({
  title: z.string().min(1).max(200).optional(),
});

export async function GET() {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const rows = await db
    .select({
      id: chatConversations.id,
      title: chatConversations.title,
      createdAt: chatConversations.createdAt,
      updatedAt: chatConversations.updatedAt,
    })
    .from(chatConversations)
    .orderBy(desc(chatConversations.updatedAt));
  return NextResponse.json({
    conversations: rows.map((r) => ({
      id: r.id,
      title: r.title,
      createdAt: r.createdAt?.toISOString() ?? null,
      updatedAt: r.updatedAt?.toISOString() ?? null,
    })),
  });
}

export async function POST(req: Request) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    json = {};
  }
  const parsed = createBody.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const id = nanoid();
  const now = new Date();
  const title = parsed.data.title?.trim() || "New chat";
  const db = getDb();
  await db.insert(chatConversations).values({
    id,
    title,
    createdAt: now,
    updatedAt: now,
  });
  return NextResponse.json({ id, title });
}
