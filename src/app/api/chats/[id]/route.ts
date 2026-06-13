import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { getDb } from "@/db";
import { chatConversations, chatMessages } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";

export const runtime = "nodejs";

const patchBody = z.object({
  title: z.string().min(1).max(200),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const db = getDb();
  const [conv] = await db
    .select()
    .from(chatConversations)
    .where(eq(chatConversations.id, id));
  if (!conv) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const msgs = await db
    .select({
      id: chatMessages.id,
      role: chatMessages.role,
      content: chatMessages.content,
      createdAt: chatMessages.createdAt,
    })
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, id))
    .orderBy(asc(chatMessages.createdAt));
  return NextResponse.json({
    conversation: {
      id: conv.id,
      title: conv.title,
      createdAt: conv.createdAt?.toISOString() ?? null,
      updatedAt: conv.updatedAt?.toISOString() ?? null,
    },
    messages: msgs.map((m) => ({
      id: m.id,
      role: m.role as "user" | "assistant",
      content: m.content,
      createdAt: m.createdAt?.toISOString() ?? null,
    })),
  });
}

export async function PATCH(req: Request, { params }: Params) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = patchBody.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const db = getDb();
  const existing = await db
    .select({ id: chatConversations.id })
    .from(chatConversations)
    .where(eq(chatConversations.id, id));
  if (!existing.length) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const now = new Date();
  await db
    .update(chatConversations)
    .set({ title: parsed.data.title.trim(), updatedAt: now })
    .where(eq(chatConversations.id, id));
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const db = getDb();
  await db.delete(chatConversations).where(eq(chatConversations.id, id));
  return NextResponse.json({ ok: true });
}
