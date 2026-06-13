const STORAGE_KEY = "mark_finance_symbols_v1";

/** TradingView symbols, e.g. `COINBASE:BTCUSD` */
export const DEFAULT_FINANCE_SYMBOLS: readonly string[] = [
  "COINBASE:BTCUSD",
  "COINBASE:ETHUSD",
  "COINBASE:SOLUSD",
  "BINANCE:BNBUSD",
  "COINBASE:AVAXUSD",
  "COINBASE:LINKUSD",
  "NASDAQ:NVDA",
  "COINBASE:DOTUSD",
];

export function loadFinanceSymbols(): string[] {
  if (typeof window === "undefined") return [...DEFAULT_FINANCE_SYMBOLS];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...DEFAULT_FINANCE_SYMBOLS];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...DEFAULT_FINANCE_SYMBOLS];
    const cleaned = parsed
      .map((s) => (typeof s === "string" ? s.trim() : ""))
      .filter(Boolean);
    const out: string[] = [];
    for (let i = 0; i < 8; i++) {
      out.push(cleaned[i] ?? DEFAULT_FINANCE_SYMBOLS[i] ?? "COINBASE:BTCUSD");
    }
    return out;
  } catch {
    return [...DEFAULT_FINANCE_SYMBOLS];
  }
}

export function saveFinanceSymbols(symbols: string[]): void {
  const next = symbols
    .slice(0, 8)
    .map((s) => s.trim())
    .filter(Boolean);
  while (next.length < 8) {
    next.push(DEFAULT_FINANCE_SYMBOLS[next.length] ?? "COINBASE:BTCUSD");
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent("mark-finance-symbols-updated"));
}
