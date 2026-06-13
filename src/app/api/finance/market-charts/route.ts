import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { readCache, writeCache, pruneFinanceCache } from "@/lib/finance-cache";
import {
  fetchCoinGeckoMarkets,
  fetchYahooCloses,
  tvSymbolBase,
  tvToCoingeckoId,
  tvToYahooSymbol,
  type MarketSlot,
} from "@/lib/market-series";

export const runtime = "nodejs";

const CACHE_PREFIX = "finance_market_charts_";
const TTL_MS = 90 * 1000;

function syntheticFlat(n = 24): number[] {
  return Array.from({ length: n }, (_, i) => 100 + Math.sin(i / 4) * 0.4);
}

export async function GET(req: Request) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("symbols") ?? "";
  const symbols = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
  if (!symbols.length) {
    return NextResponse.json({ error: "Missing symbols query" }, { status: 400 });
  }

  await pruneFinanceCache();
  const cacheKey = CACHE_PREFIX + symbols.join("|");
  const cached = await readCache<{ slots: MarketSlot[]; fetchedAt: string }>(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  const cgIds = symbols.map(tvToCoingeckoId).filter((x): x is string => Boolean(x));
  const cgMap = await fetchCoinGeckoMarkets(cgIds);

  const yahooJobs: { tv: string; ticker: string }[] = [];
  for (const tv of symbols) {
    if (tvToCoingeckoId(tv)) continue;
    const y = tvToYahooSymbol(tv);
    if (y) yahooJobs.push({ tv, ticker: y });
  }
  const yahooResults = new Map<string, number[] | null>();
  await Promise.all(
    yahooJobs.map(async ({ tv, ticker }) => {
      const closes = await fetchYahooCloses(ticker);
      yahooResults.set(tv, closes);
    }),
  );

  const slots: MarketSlot[] = symbols.map((tv) => {
    const label = tvSymbolBase(tv);
    const cgId = tvToCoingeckoId(tv);
    if (cgId) {
      const row = cgMap.get(cgId);
      const spark = row?.sparkline_in_7d?.price?.filter(
        (x): x is number => typeof x === "number" && !Number.isNaN(x),
      );
      return {
        tvSymbol: tv,
        label,
        name: row?.name ?? null,
        currentPrice: row?.current_price ?? null,
        changePct24h: row?.price_change_percentage_24h ?? null,
        high24h: row?.high_24h ?? null,
        low24h: row?.low_24h ?? null,
        volume24h: row?.total_volume ?? null,
        rank: row?.market_cap_rank ?? null,
        sparkline: spark && spark.length >= 2 ? spark : syntheticFlat(),
        source: "coingecko" as const,
      };
    }
    const closes = yahooResults.get(tv);
    if (closes && closes.length >= 2) {
      const first = closes[0]!;
      const last = closes[closes.length - 1]!;
      const changePct = first !== 0 ? ((last - first) / first) * 100 : null;
      const hi = Math.max(...closes);
      const lo = Math.min(...closes);
      const ySym = tvToYahooSymbol(tv);
      return {
        tvSymbol: tv,
        label,
        name: ySym ?? null,
        currentPrice: last,
        changePct24h: changePct,
        high24h: hi,
        low24h: lo,
        volume24h: null,
        rank: null,
        sparkline: closes,
        source: "yahoo" as const,
      };
    }
    return {
      tvSymbol: tv,
      label,
      name: null,
      currentPrice: null,
      changePct24h: null,
      high24h: null,
      low24h: null,
      volume24h: null,
      rank: null,
      sparkline: syntheticFlat(),
      source: "none" as const,
    };
  });

  const payload = { slots, fetchedAt: new Date().toISOString() };
  await writeCache(cacheKey, payload, TTL_MS);
  return NextResponse.json(payload);
}
