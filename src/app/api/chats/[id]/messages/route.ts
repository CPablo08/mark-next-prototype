import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { getDb } from "@/db";
import { chatConversations, chatMessages } from "@/db/schema";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";

export const runtime = "nodejs";

const appendBody = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(200000),
});

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: conversationId } = await params;
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = appendBody.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const db = getDb();
  const [conv] = await db
    .select({ id: chatConversations.id })
    .from(chatConversations)
    .where(eq(chatConversations.id, conversationId));
  if (!conv) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const msgId = nanoid();
  const now = new Date();
  await db.insert(chatMessages).values({
    id: msgId,
    conversationId,
    role: parsed.data.role,
    content: parsed.data.content,
    createdAt: now,
  });
  await db
    .update(chatConversations)
    .set({ updatedAt: now })
    .where(eq(chatConversations.id, conversationId));
  return NextResponse.json({ id: msgId });
}
