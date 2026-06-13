import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { readCache, writeCache, pruneFinanceCache } from "@/lib/finance-cache";

export const runtime = "nodejs";

const CACHE_KEY = "finance_overview_v4";
const TTL_MS = 5 * 60 * 1000;

type Overview = {
  crypto: { id: string; usd: number | null }[];
  spotLine: string;
  fetchedAt: string;
};

async function fetchCrypto(): Promise<{ id: string; usd: number | null }[]> {
  const url =
    "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd";
  const res = await fetch(url, { next: { revalidate: 0 } });
  if (!res.ok) {
    return [
      { id: "bitcoin", usd: null },
      { id: "ethereum", usd: null },
      { id: "solana", usd: null },
    ];
  }
  const data = (await res.json()) as Record<
    string,
    { usd?: number } | undefined
  >;
  return ["bitcoin", "ethereum", "solana"].map((id) => ({
    id,
    usd: data[id]?.usd ?? null,
  }));
}

function spotLineFrom(crypto: { id: string; usd: number | null }[]): string {
  const label = (id: string) =>
    id === "bitcoin" ? "BTC" : id === "ethereum" ? "ETH" : id === "solana" ? "SOL" : id;
  return crypto
    .map((c) => {
      const p =
        c.usd != null
          ? `$${c.usd.toLocaleString(undefined, { maximumFractionDigits: c.usd >= 1000 ? 0 : 2 })}`
          : "—";
      return `${label(c.id)} ${p}`;
    })
    .join("   ·   ");
}

async function buildOverview(): Promise<Overview> {
  const crypto = await fetchCrypto();
  return {
    crypto,
    spotLine: spotLineFrom(crypto),
    fetchedAt: new Date().toISOString(),
  };
}

export async function GET() {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await pruneFinanceCache();
  const cached = await readCache<Overview>(CACHE_KEY);
  if (cached) {
    return NextResponse.json(cached);
  }
  const overview = await buildOverview();
  await writeCache(CACHE_KEY, overview, TTL_MS);
  return NextResponse.json(overview);
}
