import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { getDb } from "@/db";
import { vaultRecords } from "@/db/schema";
import { desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";

export const runtime = "nodejs";

const createBody = z.object({
  ciphertext: z.string().min(1),
  iv: z.string().min(1),
  salt: z.string().min(1),
  kdfParamsJson: z.string().min(1),
});

export async function GET() {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const rows = await db
    .select({
      id: vaultRecords.id,
      ciphertext: vaultRecords.ciphertext,
      iv: vaultRecords.iv,
      salt: vaultRecords.salt,
      kdfParamsJson: vaultRecords.kdfParamsJson,
      updatedAt: vaultRecords.updatedAt,
    })
    .from(vaultRecords)
    .orderBy(desc(vaultRecords.updatedAt));
  return NextResponse.json({ records: rows });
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
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = createBody.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const id = nanoid();
  const now = new Date();
  const db = getDb();
  await db.insert(vaultRecords).values({
    id,
    ciphertext: parsed.data.ciphertext,
    iv: parsed.data.iv,
    salt: parsed.data.salt,
    kdfParamsJson: parsed.data.kdfParamsJson,
    createdAt: now,
    updatedAt: now,
  });
  return NextResponse.json({ id });
}
