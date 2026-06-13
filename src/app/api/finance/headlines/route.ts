import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { readCache, writeCache, pruneFinanceCache } from "@/lib/finance-cache";
import { fetchBbcBusinessFeed, fetchNewsApiBusiness } from "@/lib/finance-business-news";
import type { BusinessArticle } from "@/lib/finance-business-news";

export const runtime = "nodejs";

const CACHE_KEY = "finance_headlines_v1";
/** Refresh headline feed hourly */
const TTL_MS = 60 * 60 * 1000;

async function loadBusinessNews(): Promise<{
  businessNews: BusinessArticle[];
  newsProvider: "newsapi" | "bbc" | "none";
}> {
  const fromNewsApi = await fetchNewsApiBusiness();
  if (fromNewsApi && fromNewsApi.length > 0) {
    return { businessNews: fromNewsApi, newsProvider: "newsapi" };
  }
  const bbc = await fetchBbcBusinessFeed();
  if (bbc.length > 0) {
    return { businessNews: bbc, newsProvider: "bbc" };
  }
  return { businessNews: [], newsProvider: "none" };
}

export async function GET() {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await pruneFinanceCache();
  const cached = await readCache<{
    businessNews: BusinessArticle[];
    newsProvider: "newsapi" | "bbc" | "none";
    fetchedAt: string;
  }>(CACHE_KEY);
  if (cached) {
    return NextResponse.json(cached);
  }
  const { businessNews, newsProvider } = await loadBusinessNews();
  const payload = {
    businessNews,
    newsProvider,
    fetchedAt: new Date().toISOString(),
  };
  await writeCache(CACHE_KEY, payload, TTL_MS);
  return NextResponse.json(payload);
}
