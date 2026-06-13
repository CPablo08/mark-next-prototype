import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { getDb } from "@/db";
import { workspaceFiles } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { readFileSync, existsSync } from "fs";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string; fileId: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: workspaceId, fileId } = await params;
  const db = getDb();
  const [row] = await db
    .select()
    .from(workspaceFiles)
    .where(
      and(
        eq(workspaceFiles.workspaceId, workspaceId),
        eq(workspaceFiles.id, fileId),
      ),
    );
  if (!row || !existsSync(row.pathOnDisk)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const data = readFileSync(row.pathOnDisk);
  return new NextResponse(data, {
    headers: {
      "Content-Type": row.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(row.originalName)}"`,
    },
  });
}
