import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { getDb } from "@/db";
import { workspaces, workspaceFiles } from "@/db/schema";
import { eq } from "drizzle-orm";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { nanoid } from "nanoid";
import { uploadsDir } from "@/lib/paths";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: workspaceId } = await params;
  const db = getDb();
  const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
  if (!ws) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof Blob)) {
    return NextResponse.json({ error: "Missing file" }, { status: 400 });
  }
  const originalName = (form.get("filename") as string) || "upload";
  const fileId = nanoid();
  const dir = uploadsDir(workspaceId);
  mkdirSync(dir, { recursive: true });
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storedName = `${fileId}_${safeName}`;
  const pathOnDisk = join(dir, storedName);
  const buf = Buffer.from(await file.arrayBuffer());
  writeFileSync(pathOnDisk, buf);
  const mimeType = file.type || "application/octet-stream";
  const now = new Date();
  await db.insert(workspaceFiles).values({
    id: fileId,
    workspaceId,
    originalName,
    pathOnDisk,
    mimeType,
    size: buf.length,
    createdAt: now,
  });
  return NextResponse.json({
    id: fileId,
    originalName,
    mimeType,
    size: buf.length,
  });
}
