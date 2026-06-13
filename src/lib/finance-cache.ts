import { getDb } from "@/db";
import { financeCache } from "@/db/schema";
import { eq, lt } from "drizzle-orm";

export async function readCache<T>(key: string): Promise<T | null> {
  const db = getDb();
  const now = new Date();
  const [row] = await db.select().from(financeCache).where(eq(financeCache.key, key));
  if (!row) return null;
  if (row.expiresAt < now) {
    await db.delete(financeCache).where(eq(financeCache.key, key));
    return null;
  }
  try {
    return JSON.parse(row.payloadJson) as T;
  } catch {
    return null;
  }
}

export async function writeCache(key: string, value: unknown, ttlMs: number) {
  const db = getDb();
  const expiresAt = new Date(Date.now() + ttlMs);
  await db.delete(financeCache).where(eq(financeCache.key, key));
  await db.insert(financeCache).values({
    key,
    payloadJson: JSON.stringify(value),
    expiresAt,
  });
}

export async function pruneFinanceCache() {
  const db = getDb();
  const now = new Date();
  await db.delete(financeCache).where(lt(financeCache.expiresAt, now));
}
