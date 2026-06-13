/** Map TV-style symbol base (e.g. BTC from BTCUSD) to CoinGecko id */
const BASE_TO_CG: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  BNB: "binancecoin",
  AVAX: "avalanche-2",
  LINK: "chainlink",
  DOT: "polkadot",
  MATIC: "matic-network",
  POL: "matic-network",
  XRP: "ripple",
  DOGE: "dogecoin",
  ADA: "cardano",
  ATOM: "cosmos",
  LTC: "litecoin",
  UNI: "uniswap",
  ARB: "arbitrum",
  OP: "optimism",
  NEAR: "near",
  APT: "aptos",
  SUI: "sui",
};

export function tvSymbolBase(tv: string): string {
  const raw = tv.trim().toUpperCase();
  const part = raw.includes(":") ? raw.split(":").pop() ?? raw : raw;
  const m = part.match(/^([A-Z0-9]+)(USD|USDT|EUR)$/);
  return (m?.[1] ?? part.replace(/[^A-Z0-9]/g, "")) || part;
}

export function tvToCoingeckoId(tv: string): string | null {
  const base = tvSymbolBase(tv);
  return BASE_TO_CG[base] ?? null;
}

/** Yahoo Finance chart symbol (US equities) */
export function tvToYahooSymbol(tv: string): string | null {
  const u = tv.trim().toUpperCase();
  if (u.startsWith("NASDAQ:")) return u.slice(7);
  if (u.startsWith("NYSE:")) return u.slice(5);
  if (u.startsWith("AMEX:")) return u.slice(5);
  return null;
}

const UA =
  "Mozilla/5.0 (compatible; MARK/1.0; +https://github.com) AppleWebKit/537.36";

export type CoinGeckoMarketRow = {
  id: string;
  symbol: string;
  name: string;
  current_price: number | null;
  price_change_percentage_24h: number | null;
  high_24h?: number | null;
  low_24h?: number | null;
  total_volume?: number | null;
  market_cap_rank?: number | null;
  sparkline_in_7d?: { price?: number[] };
};

export async function fetchCoinGeckoMarkets(
  ids: string[],
): Promise<Map<string, CoinGeckoMarketRow>> {
  const uniq = [...new Set(ids.filter(Boolean))];
  const out = new Map<string, CoinGeckoMarketRow>();
  if (!uniq.length) return out;
  const url = new URL("https://api.coingecko.com/api/v3/coins/markets");
  url.searchParams.set("vs_currency", "usd");
  url.searchParams.set("ids", uniq.join(","));
  url.searchParams.set("sparkline", "true");
  url.searchParams.set("price_change_percentage", "24h");
  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json", "User-Agent": UA },
    next: { revalidate: 0 },
  });
  if (!res.ok) return out;
  const rows = (await res.json()) as CoinGeckoMarketRow[];
  for (const r of rows) {
    out.set(r.id, r);
  }
  return out;
}

export async function fetchYahooCloses(ticker: string): Promise<number[] | null> {
  const sym = ticker.trim().toUpperCase();
  if (!sym) return null;
  const u = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=7d&interval=1d`;
  const res = await fetch(u, {
    headers: { Accept: "application/json", "User-Agent": UA },
    next: { revalidate: 0 },
  });
  if (!res.ok) return null;
  const j = (await res.json()) as {
    chart?: { result?: Array<{ indicators?: { quote?: Array<{ close?: (number | null)[] }> } }> };
  };
  const closes = j.chart?.result?.[0]?.indicators?.quote?.[0]?.close;
  if (!closes?.length) return null;
  const nums = closes.filter((x): x is number => typeof x === "number" && !Number.isNaN(x));
  return nums.length >= 2 ? nums : null;
}

export type MarketSlot = {
  tvSymbol: string;
  label: string;
  name: string | null;
  currentPrice: number | null;
  changePct24h: number | null;
  high24h: number | null;
  low24h: number | null;
  volume24h: number | null;
  rank: number | null;
  sparkline: number[];
  source: "coingecko" | "yahoo" | "none";
};
