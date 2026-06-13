import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import {
  elevenLabsKeyNeedsCleanup,
  normalizeElevenLabsApiKey,
} from "@/lib/env-secret-normalize";
import { getDb } from "@/db";
import { workspaces } from "@/db/schema";
import { desc } from "drizzle-orm";

export const runtime = "nodejs";

export async function GET() {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const recent = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      updatedAt: workspaces.updatedAt,
    })
    .from(workspaces)
    .orderBy(desc(workspaces.updatedAt))
    .limit(5);

  const iron = process.env.IRON_SESSION_PASSWORD ?? "";
  const elevenRaw = process.env.ELEVENLABS_API_KEY;
  const elevenNorm = normalizeElevenLabsApiKey(elevenRaw);
  return NextResponse.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
    elevenlabsConfigured: elevenNorm.length > 0,
    elevenlabsKeyNeedsCleanup: elevenLabsKeyNeedsCleanup(elevenRaw),
    elevenlabsVoiceConfigured: Boolean(process.env.ELEVENLABS_VOICE_ID?.trim()),
    newsApiConfigured: Boolean(process.env.NEWSAPI_KEY?.trim()),
    appPasswordConfigured: Boolean(process.env.MARK_APP_PASSWORD),
    ironSessionConfigured: iron.length >= 32,
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    recentWorkspaces: recent.map((w) => ({
      id: w.id,
      name: w.name,
      updatedAt: w.updatedAt?.toISOString() ?? null,
    })),
  });
}
