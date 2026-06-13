import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { getDb } from "@/db";
import { workspaces } from "@/db/schema";
import { desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import { defaultGraph } from "@/lib/workspace-schema";

export const runtime = "nodejs";

export async function GET() {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const rows = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      updatedAt: workspaces.updatedAt,
    })
    .from(workspaces)
    .orderBy(desc(workspaces.updatedAt));
  return NextResponse.json({ workspaces: rows });
}

export async function POST(req: Request) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: { name?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const name = (body.name ?? "Untitled").trim() || "Untitled";
  const id = nanoid();
  const now = new Date();
  const graph = JSON.stringify(defaultGraph());
  const db = getDb();
  await db.insert(workspaces).values({
    id,
    name,
    graphJson: graph,
    createdAt: now,
    updatedAt: now,
  });
  return NextResponse.json({ id, name, graph: defaultGraph() });
}
