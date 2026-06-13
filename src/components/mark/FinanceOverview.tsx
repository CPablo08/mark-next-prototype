"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { loadFinanceSymbols } from "@/lib/finance-preferences";
import type { BusinessArticle } from "@/lib/finance-business-news";
import type { MarketSlot } from "@/lib/market-series";
import { FinanceSparkline } from "./FinanceSparkline";

type HeadlinesPayload = {
  businessNews: BusinessArticle[];
  newsProvider: "newsapi" | "bbc" | "none";
  fetchedAt: string;
};

type Overview = {
  crypto: { id: string; usd: number | null }[];
  spotLine: string;
  fetchedAt: string;
};

const CAROUSEL_MS = 10_000;
const HEADLINES_REFRESH_MS = 60 * 60 * 1000;

function providerLabel(p: HeadlinesPayload["newsProvider"]): string {
  if (p === "newsapi") return "NewsAPI";
  if (p === "bbc") return "BBC News";
  return "News";
}

function fmtPrice(n: number | null): string {
  if (n == null || Number.isNaN(n)) return "—";
  if (n >= 1000) return `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  if (n >= 1) return `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `$${n.toLocaleString(undefined, { maximumFractionDigits: 6 })}`;
}

function fmtPct(n: number | null): string {
  if (n == null || Number.isNaN(n)) return "—";
  const s = n >= 0 ? "+" : "";
  return `${s}${n.toFixed(2)}%`;
}

function fmtVol(n: number | null): string {
  if (n == null || Number.isNaN(n)) return "—";
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

export function FinanceOverview() {
  const [symbols, setSymbols] = useState<string[]>(() => loadFinanceSymbols());
  const [overview, setOverview] = useState<Overview | null>(null);
  const [headlines, setHeadlines] = useState<HeadlinesPayload | null>(null);
  const [slots, setSlots] = useState<MarketSlot[]>([]);
  const [briefOpen, setBriefOpen] = useState(false);
  const [carouselIdx, setCarouselIdx] = useState(0);

  const reloadSymbols = useCallback(() => {
    setSymbols(loadFinanceSymbols());
  }, []);

  useEffect(() => {
    const onUpdate = () => reloadSymbols();
    window.addEventListener("mark-finance-symbols-updated", onUpdate);
    return () => window.removeEventListener("mark-finance-symbols-updated", onUpdate);
  }, [reloadSymbols]);

  const loadOverview = useCallback(async () => {
    const res = await fetch("/api/finance/overview");
    if (!res.ok) return;
    setOverview((await res.json()) as Overview);
  }, []);

  const loadHeadlines = useCallback(async () => {
    const res = await fetch("/api/finance/headlines");
    if (!res.ok) return;
    setHeadlines((await res.json()) as HeadlinesPayload);
  }, []);

  const loadCharts = useCallback(async (sym: string[]) => {
    if (!sym.length) return;
    const q = encodeURIComponent(sym.join(","));
    const res = await fetch(`/api/finance/market-charts?symbols=${q}`);
    if (!res.ok) return;
    const data = (await res.json()) as { slots: MarketSlot[] };
    setSlots(data.slots ?? []);
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadOverview());
  }, [loadOverview]);

  useEffect(() => {
    queueMicrotask(() => void loadHeadlines());
    const t = window.setInterval(() => void loadHeadlines(), HEADLINES_REFRESH_MS);
    return () => window.clearInterval(t);
  }, [loadHeadlines]);

  useEffect(() => {
    queueMicrotask(() => void loadCharts(symbols));
  }, [symbols, loadCharts]);

  const articles = headlines?.businessNews ?? [];
  const n = articles.length;

  useEffect(() => {
    if (n <= 1) return;
    const t = window.setInterval(() => {
      setCarouselIdx((i) => (i + 1) % n);
    }, CAROUSEL_MS);
    return () => window.clearInterval(t);
  }, [n]);

  useEffect(() => {
    queueMicrotask(() => setCarouselIdx(0));
  }, [headlines?.fetchedAt]);

  const current = articles[carouselIdx] ?? null;

  const slotByTv = useMemo(() => {
    const m = new Map<string, MarketSlot>();
    for (const s of slots) {
      m.set(s.tvSymbol, s);
    }
    return m;
  }, [slots]);

  return (
    <div className="isolate flex h-full min-h-0 flex-col overflow-hidden bg-[#030711]">
      {/* Headline strip — shrink-0 so tiles scroll independently below */}
      <div className="shrink-0 px-3 pb-2 pt-3">
        <div className="mx-auto max-w-[1920px] rounded-2xl border border-white/12 bg-[#070d18]/92 px-4 py-3 shadow-[0_16px_48px_rgba(0,0,0,0.55)] backdrop-blur-xl">
          {current ? (
            <div
              key={carouselIdx}
              className="flex flex-col gap-3 transition-opacity duration-500 sm:flex-row sm:items-stretch"
            >
              <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/40 sm:h-auto sm:w-[200px]">
                {current.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={current.image}
                    alt=""
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-gradient-to-br from-cyan-950/40 to-[#0a1020] text-xs text-zinc-600">
                    No image
                  </div>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-cyan-100/90">
                      Live desk
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      {providerLabel(headlines?.newsProvider ?? "none")}
                      {headlines?.fetchedAt
                        ? ` · updated ${new Date(headlines.fetchedAt).toLocaleString()}`
                        : ""}
                    </span>
                    {n > 1 ? (
                      <span className="text-[10px] text-zinc-600">
                        Story {carouselIdx + 1}/{n} · auto-advance every 10s
                      </span>
                    ) : null}
                  </div>
                  <a
                    href={current.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 line-clamp-2 text-base font-semibold leading-snug text-zinc-100 decoration-white/15 underline-offset-2 hover:text-cyan-100/95 hover:underline"
                  >
                    {current.title}
                  </a>
                  {current.description ? (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                      {current.description}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  {overview?.spotLine ? (
                    <p className="font-mono text-[11px] tabular-nums text-cyan-200/85">{overview.spotLine}</p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    {n > 1 ? (
                      <div
                        className="flex max-w-[220px] gap-1 overflow-x-auto py-0.5 sm:max-w-xs"
                        aria-label="Story position"
                      >
                        {articles.map((_, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setCarouselIdx(i)}
                            className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                              i === carouselIdx ? "bg-cyan-400" : "bg-zinc-600 hover:bg-zinc-500"
                            }`}
                            aria-label={`Show story ${i + 1}`}
                          />
                        ))}
                      </div>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setBriefOpen(true)}
                      className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-50 hover:bg-cyan-500/25"
                    >
                      Expand briefing
                    </button>
                    {current.url ? (
                      <a
                        href={current.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10"
                      >
                        Open report
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-center text-sm text-zinc-500">Loading headlines…</p>
          )}
        </div>
      </div>

      {/* Market tiles — scroll inside panel so headline never overlaps charts */}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain px-3 pb-6 pt-0 sm:px-4">
        <div className="mx-auto grid max-w-[1920px] grid-cols-2 content-start gap-3 sm:gap-4 lg:grid-cols-4">
          {symbols.map((sym) => {
            const slot = slotByTv.get(sym);
            const up = (slot?.changePct24h ?? 0) >= 0;
            const prices = slot?.sparkline ?? [];
            const period = slot?.source === "coingecko" || slot?.source === "yahoo" ? "7d" : "—";
            return (
              <div
                key={sym}
                className="flex min-h-[200px] flex-col overflow-hidden rounded-xl border border-white/10 bg-[#050a12] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]"
              >
                <div className="flex items-start justify-between gap-2 border-b border-white/8 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate font-mono text-[11px] text-cyan-200/90">{sym}</span>
                      {slot?.rank != null ? (
                        <span className="shrink-0 rounded border border-white/10 bg-white/5 px-1 py-px text-[9px] tabular-nums text-zinc-400">
                          #{slot.rank}
                        </span>
                      ) : null}
                    </div>
                    {slot?.name ? (
                      <div className="mt-0.5 truncate text-[10px] text-zinc-400">{slot.name}</div>
                    ) : null}
                    <div className="mt-0.5 text-[9px] text-zinc-600">
                      {slot?.source === "coingecko"
                        ? "CoinGecko · spot + 7d path"
                        : slot?.source === "yahoo"
                          ? "Yahoo · daily closes"
                          : "No feed"}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-sm font-semibold tabular-nums text-zinc-100">
                      {fmtPrice(slot?.currentPrice ?? null)}
                    </div>
                    <div
                      className={`text-[11px] font-medium tabular-nums ${
                        up ? "text-cyan-300/90" : "text-amber-300/90"
                      }`}
                    >
                      {fmtPct(slot?.changePct24h ?? null)}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 border-b border-white/6 px-3 py-1.5 text-[9px] text-zinc-500">
                  <span>
                    24h H{" "}
                    <span className="font-mono text-zinc-300">{fmtPrice(slot?.high24h ?? null)}</span>
                  </span>
                  <span className="text-right">
                    24h L{" "}
                    <span className="font-mono text-zinc-300">{fmtPrice(slot?.low24h ?? null)}</span>
                  </span>
                  <span className="col-span-2 text-zinc-600">
                    Vol{" "}
                    <span className="font-mono text-zinc-400">{fmtVol(slot?.volume24h ?? null)}</span>
                  </span>
                </div>
                <div className="relative min-h-0 flex-1 bg-gradient-to-b from-black/25 to-[#030711]/80 px-1 pb-1.5 pt-1">
                  <div className="h-[88px] w-full sm:h-[96px]">
                    <FinanceSparkline prices={prices} up={up} periodLabel={period} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {briefOpen ? (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="finance-brief-title"
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setBriefOpen(false)}
            aria-label="Close briefing"
          />
          <div className="relative flex max-h-[min(92dvh,820px)] w-full max-w-3xl flex-col rounded-t-2xl border border-white/12 bg-[#070d18] shadow-2xl sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div>
                <h2 id="finance-brief-title" className="text-base font-medium text-zinc-100">
                  Business briefing
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Headlines refresh about every hour. Rotate the live desk for quick scans between
                  stories.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBriefOpen(false)}
                className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1 text-sm text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
              >
                Close
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-5">
              <ul className="space-y-3">
                {articles.map((a, idx) => (
                  <li
                    key={`${a.url}-${idx}`}
                    className="flex gap-3 rounded-xl border border-white/8 bg-black/25 p-3 transition-colors hover:border-cyan-500/20"
                  >
                    <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                      {a.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={a.image}
                          alt=""
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer-when-downgrade"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[10px] text-zinc-600">
                          —
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-zinc-500">
                        <span className="text-cyan-500/90">{a.source}</span>
                        {a.publishedAt ? <span>· {a.publishedAt}</span> : null}
                      </div>
                      <a
                        href={a.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 block text-sm font-medium leading-snug text-zinc-200 hover:text-cyan-100/90"
                      >
                        {a.title}
                      </a>
                      {a.description ? (
                        <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{a.description}</p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
