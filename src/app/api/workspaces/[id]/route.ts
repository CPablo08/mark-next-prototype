import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { getDb } from "@/db";
import { workspaces, workspaceFiles } from "@/db/schema";
import { eq } from "drizzle-orm";
import { workspaceGraphSchema } from "@/lib/workspace-schema";
import { rmSync, existsSync } from "fs";
import { uploadsDir } from "@/lib/paths";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const db = getDb();
  const [row] = await db.select().from(workspaces).where(eq(workspaces.id, id));
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  let graph: unknown;
  try {
    graph = JSON.parse(row.graphJson);
  } catch {
    graph = { nodes: [], edges: [] };
  }
  return NextResponse.json({
    id: row.id,
    name: row.name,
    graph,
    updatedAt: row.updatedAt?.toISOString() ?? null,
  });
}

export async function PUT(req: Request, { params }: Params) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  let body: { name?: string; graph?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const db = getDb();
  const [existing] = await db.select().from(workspaces).where(eq(workspaces.id, id));
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const now = new Date();
  const name = body.name !== undefined ? String(body.name).trim() || existing.name : existing.name;
  let graphJson = existing.graphJson;
  if (body.graph !== undefined) {
    const parsed = workspaceGraphSchema.safeParse(body.graph);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid graph", details: parsed.error.flatten() },
        { status: 400 },
      );
    }
    graphJson = JSON.stringify(parsed.data);
  }
  await db
    .update(workspaces)
    .set({ name, graphJson, updatedAt: now })
    .where(eq(workspaces.id, id));
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const db = getDb();
  const dir = uploadsDir(id);
  if (existsSync(dir)) {
    rmSync(dir, { recursive: true, force: true });
  }
  await db.delete(workspaceFiles).where(eq(workspaceFiles.workspaceId, id));
  await db.delete(workspaces).where(eq(workspaces.id, id));
  return NextResponse.json({ ok: true });
}
