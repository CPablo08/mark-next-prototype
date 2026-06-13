"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_FINANCE_SYMBOLS,
  loadFinanceSymbols,
  saveFinanceSymbols,
} from "@/lib/finance-preferences";

type Status = {
  geminiConfigured: boolean;
  geminiModel: string;
  elevenlabsConfigured: boolean;
  /** True when .env had quotes or spaces around the key (MARK strips them server-side). */
  elevenlabsKeyNeedsCleanup: boolean;
  elevenlabsVoiceConfigured: boolean;
  newsApiConfigured: boolean;
  appPasswordConfigured: boolean;
  ironSessionConfigured: boolean;
  databaseConfigured: boolean;
  recentWorkspaces: { id: string; name: string; updatedAt: string | null }[];
};

type Props = {
  open: boolean;
  onClose: () => void;
};

function Pill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
        ok
          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
          : "border-amber-500/40 bg-amber-500/10 text-amber-100"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-emerald-400" : "bg-amber-400"}`} />
      {label}
    </span>
  );
}

export function MarkSettingsModal({ open, onClose }: Props) {
  const [status, setStatus] = useState<Status | null>(null);
  const [financeSymbols, setFinanceSymbols] = useState<string[]>(() => [
    ...DEFAULT_FINANCE_SYMBOLS,
  ]);
  const [financeSaved, setFinanceSaved] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/status");
    if (!res.ok) return;
    setStatus((await res.json()) as Status);
  }, []);

  useEffect(() => {
    if (!open) return;
    queueMicrotask(() => {
      void load();
      setFinanceSymbols(loadFinanceSymbols());
      setFinanceSaved(false);
    });
  }, [open, load]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mark-settings-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-label="Close settings"
      />
      <div className="relative max-h-[min(90dvh,720px)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/12 bg-[#070d18] p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 id="mark-settings-title" className="text-lg font-medium text-zinc-100">
              Settings
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              MARK reads secrets from the server environment. Edit <code className="text-zinc-400">.env</code>{" "}
              and restart the app to apply changes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 px-2 py-1 text-sm text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
          >
            Close
          </button>
        </div>

        {!status ? (
          <p className="text-sm text-zinc-500">Loading…</p>
        ) : (
          <div className="space-y-6 text-sm">
            <section>
              <h3 className="mb-2 text-[11px] uppercase tracking-[0.2em] text-cyan-200/50">Status</h3>
              <div className="flex flex-wrap gap-2">
                <Pill ok={status.geminiConfigured} label="GEMINI_API_KEY" />
                <Pill ok={status.elevenlabsConfigured} label="ELEVENLABS_API_KEY" />
                <Pill ok={status.elevenlabsVoiceConfigured} label="ELEVENLABS_VOICE_ID" />
                <Pill ok={status.newsApiConfigured} label="NEWSAPI_KEY (optional)" />
                <Pill ok={status.appPasswordConfigured} label="MARK_APP_PASSWORD" />
                <Pill ok={status.ironSessionConfigured} label="IRON_SESSION_PASSWORD (32+)" />
                <Pill ok={status.databaseConfigured} label="DATABASE_URL" />
              </div>
              <p className="mt-2 text-xs text-zinc-500">
                Gemini model in use:{" "}
                <code className="rounded bg-black/40 px-1.5 py-0.5 text-cyan-200/90">
                  {status.geminiModel}
                </code>
              </p>
              {status.elevenlabsKeyNeedsCleanup ? (
                <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-xs text-amber-100/95">
                  ElevenLabs key in <code className="text-amber-200/90">.env</code> had quotes or spaces — MARK
                  strips them when calling the API. Prefer a single unquoted line with no spaces inside the key,
                  then restart.
                </p>
              ) : null}
            </section>

            <section className="rounded-xl border border-white/10 bg-black/35 p-4">
              <h3 className="mb-2 text-[11px] uppercase tracking-[0.2em] text-cyan-200/50">Environment keys</h3>
              <ul className="space-y-2 font-mono text-[11px] leading-relaxed text-zinc-400">
                <li>
                  <span className="text-zinc-500">GEMINI_API_KEY</span> — Google AI Studio
                </li>
                <li>
                  <span className="text-zinc-500">GEMINI_MODEL</span> — optional; default{" "}
                  <span className="text-zinc-300">gemini-2.5-flash</span>
                </li>
                <li>
                  <span className="text-zinc-500">ELEVENLABS_API_KEY</span> — from{" "}
                  <span className="text-zinc-400">elevenlabs.io → Developers → API keys</span>. One line, no
                  quotes, no spaces inside the key. Restart after saving. Default TTS tries{" "}
                  <span className="text-zinc-300">eleven_turbo_v2_5</span> first for a more natural voice, then
                  other models.
                </li>
                <li>
                  <span className="text-zinc-500">ELEVENLABS_VOICE_ID</span> — optional override. Default bundled
                  voice <span className="text-zinc-400">lUTamkMw7gOzZbFIwmq4</span> is used when unset. Library voices
                  may return HTTP 402 on free ElevenLabs plans — use a clone you own if needed.
                </li>
                <li>
                  <span className="text-zinc-500">ELEVENLABS_MODEL_ID</span> — default{" "}
                  <span className="text-zinc-300">eleven_flash_v2_5</span>; use{" "}
                  <span className="text-zinc-300">eleven_multilingual_v2</span> if your voice errors
                </li>
                <li>
                  <span className="text-zinc-500">ELEVENLABS_OUTPUT_FORMAT</span> — default{" "}
                  <span className="text-zinc-300">mp3_22050_32</span> (starter-friendly)
                </li>
                <li>
                  <span className="text-zinc-500">MARK_APP_PASSWORD</span> — login gate
                </li>
                <li>
                  <span className="text-zinc-500">IRON_SESSION_PASSWORD</span> — session seal (≥32 chars)
                </li>
                <li>
                  <span className="text-zinc-500">DATABASE_URL</span>,{" "}
                  <span className="text-zinc-500">MARK_DATA_DIR</span> — SQLite & uploads
                </li>
                <li>
                  <span className="text-zinc-500">NEWSAPI_KEY</span> — optional; NewsAPI business feed.
                  Without it, Finance uses BBC Business RSS (no key).
                </li>
              </ul>
            </section>

            <section className="rounded-xl border border-white/10 bg-black/35 p-4">
              <h3 className="mb-2 text-[11px] uppercase tracking-[0.2em] text-cyan-200/50">
                Finance · TradingView symbols
              </h3>
              <p className="mb-3 text-xs text-zinc-500">
                Eight mini charts in Finance mode. Use TradingView exchange prefixes, e.g.{" "}
                <code className="text-zinc-400">COINBASE:BTCUSD</code>,{" "}
                <code className="text-zinc-400">NASDAQ:NVDA</code>.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {financeSymbols.map((sym, i) => (
                  <label key={i} className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
                    Slot {i + 1}
                    <input
                      type="text"
                      value={sym}
                      onChange={(e) => {
                        const next = [...financeSymbols];
                        next[i] = e.target.value;
                        setFinanceSymbols(next);
                        setFinanceSaved(false);
                      }}
                      className="rounded-lg border border-white/10 bg-black/60 px-2.5 py-2 font-mono text-xs normal-case tracking-normal text-zinc-100 outline-none focus:ring-1 focus:ring-cyan-500/40"
                      spellCheck={false}
                      autoComplete="off"
                    />
                  </label>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    saveFinanceSymbols(financeSymbols);
                    setFinanceSaved(true);
                  }}
                  className="rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-100 hover:bg-cyan-500/20"
                >
                  Save chart symbols
                </button>
                {financeSaved ? (
                  <span className="text-xs text-emerald-400/90">Saved — Finance will refresh.</span>
                ) : null}
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-[11px] uppercase tracking-[0.2em] text-cyan-200/50">Recent workspaces</h3>
              {status.recentWorkspaces.length === 0 ? (
                <p className="text-xs text-zinc-500">None yet.</p>
              ) : (
                <ul className="space-y-1 text-xs text-zinc-400">
                  {status.recentWorkspaces.map((w) => (
                    <li key={w.id} className="truncate">
                      {w.name}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <p className="text-[10px] leading-relaxed text-zinc-600">
              Charts in Finance are provided by TradingView.               Headlines default to <span className="text-zinc-500">BBC Business RSS</span> (hourly cache); optional{" "}
              <span className="text-zinc-500">NEWSAPI_KEY</span>. Charts use CoinGecko + Yahoo (stocks) with MARK
              styling.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
