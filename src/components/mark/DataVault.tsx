"use client";

import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  VAULT_CANVAS_TAG,
  decryptVaultRecord,
  type VaultRecordPlain,
} from "@/lib/crypto/vault-client";
import { VaultBoard } from "./VaultBoard";
import type { MarkMode } from "./BottomBar";

type ServerRecord = {
  id: string;
  ciphertext: string;
  iv: string;
  salt: string;
  kdfParamsJson: string;
  updatedAt: string;
};

export function DataVault({
  onAttachToNextMessage,
  onModeChange,
}: {
  onAttachToNextMessage: (text: string) => void;
  onModeChange?: (mode: MarkMode) => void;
}) {
  const passwordRef = useRef("");
  const [masterPassword, setMasterPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [canvasRecordId, setCanvasRecordId] = useState<string | null>(null);
  const [canvasPlain, setCanvasPlain] = useState<VaultRecordPlain | null>(null);

  const fetchCipher = useCallback(async () => {
    const res = await fetch("/api/vault");
    if (!res.ok) throw new Error("Failed to load vault");
    const data = (await res.json()) as { records: ServerRecord[] };
    return data.records;
  }, []);

  const lock = () => {
    passwordRef.current = "";
    setUnlocked(false);
    setMasterPassword("");
    setCanvasRecordId(null);
    setCanvasPlain(null);
  };

  const unlock = async () => {
    if (!masterPassword) return;
    setLoading(true);
    setErr(null);
    try {
      const recs = await fetchCipher();
      if (recs.length === 0) {
        passwordRef.current = masterPassword;
        setCanvasRecordId(null);
        setCanvasPlain(null);
        setUnlocked(true);
        return;
      }
      let foundCanvas: { id: string; plain: VaultRecordPlain; t: number } | null = null;
      for (const r of recs) {
        try {
          const plain = await decryptVaultRecord(
            masterPassword,
            r.ciphertext,
            r.iv,
            r.salt,
            r.kdfParamsJson,
          );
          if (plain.tags?.includes(VAULT_CANVAS_TAG)) {
            const t = new Date(r.updatedAt).getTime();
            if (!foundCanvas || t > foundCanvas.t) {
              foundCanvas = { id: r.id, plain, t };
            }
          }
        } catch {
          /* skip */
        }
      }
      if (!foundCanvas && recs.length > 0) {
        let anyOk = false;
        for (const r of recs) {
          try {
            await decryptVaultRecord(
              masterPassword,
              r.ciphertext,
              r.iv,
              r.salt,
              r.kdfParamsJson,
            );
            anyOk = true;
            break;
          } catch {
            /* skip */
          }
        }
        if (!anyOk) {
          setErr("Could not decrypt — check your master password.");
          setLoading(false);
          return;
        }
      }
      passwordRef.current = masterPassword;
      if (foundCanvas) {
        setCanvasRecordId(foundCanvas.id);
        setCanvasPlain(foundCanvas.plain);
      } else {
        setCanvasRecordId(null);
        setCanvasPlain(null);
      }
      setUnlocked(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Unlock failed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    startTransition(() => {
      void fetchCipher().catch(() => {});
    });
  }, [fetchCipher]);

  const canvasInitial = useMemo(
    () => canvasPlain?.canvas ?? null,
    [canvasPlain],
  );

  return (
    <div className="relative h-full">
      {toast ? (
        <div className="absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-lg border border-cyan-500/30 bg-[#0a1520]/95 px-4 py-2 text-xs text-cyan-100 shadow-lg">
          {toast}
          <button
            type="button"
            className="ml-3 text-zinc-400 hover:text-zinc-200"
            onClick={() => setToast(null)}
          >
            ×
          </button>
        </div>
      ) : null}

      {!unlocked ? (
        <div className="relative flex h-full min-h-[420px] flex-col items-center justify-center overflow-hidden px-4 py-8">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.4]"
            style={{
              background:
                "radial-gradient(ellipse 80% 50% at 50% 0%, rgba(34, 211, 238, 0.14), transparent 55%), radial-gradient(ellipse 55% 45% at 85% 90%, rgba(107, 142, 177, 0.18), transparent 50%), radial-gradient(ellipse 45% 35% at 12% 75%, rgba(34, 211, 238, 0.06), transparent 45%)",
            }}
          />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[length:100%_4px] opacity-20" />

          <div className="relative z-[1] w-full max-w-md rounded-2xl border border-cyan-500/25 bg-[#070d18]/95 px-8 py-10 backdrop-blur-xl">
            <div className="mb-6 flex flex-col items-center text-center">
              <h2 className="bg-gradient-to-b from-zinc-100 to-zinc-500 bg-clip-text text-3xl font-semibold tracking-tight text-transparent sm:text-4xl">
                Data vault
              </h2>
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-zinc-500">
                Client-side encryption. Your master password never leaves this device. Decrypt to
                open the canvas, then <span className="text-zinc-400">Encrypt & save</span> to
                persist.
              </p>
            </div>

            {err ? (
              <div className="mb-4 rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-center text-xs text-red-200/90">
                {err}
              </div>
            ) : null}

            <label className="block text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              Master password
              <input
                type="password"
                value={masterPassword}
                onChange={(e) => setMasterPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && masterPassword && !loading) void unlock();
                }}
                className="mt-1.5 w-full rounded-xl border border-cyan-500/25 bg-black/50 px-4 py-3 font-mono text-sm text-zinc-100 outline-none ring-cyan-500/25 transition-shadow placeholder:text-zinc-600 focus:border-cyan-400/45 focus:ring-2"
                placeholder="············"
                autoComplete="off"
              />
            </label>

            <button
              type="button"
              onClick={() => void unlock()}
              disabled={loading || !masterPassword}
              className="mt-5 w-full rounded-xl border border-cyan-400/45 bg-gradient-to-b from-cyan-500/20 to-[#0d2840]/90 py-3 text-sm font-medium text-cyan-50 shadow-[0_0_24px_rgba(34,211,238,0.12)] transition-all hover:border-cyan-300/55 hover:from-cyan-500/30 hover:to-[#0f3048]/95 disabled:pointer-events-none disabled:opacity-35"
            >
              {loading ? (
                <span className="inline-flex items-center justify-center gap-2">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-cyan-200/30 border-t-cyan-100" />
                  Decrypting…
                </span>
              ) : (
                "Decrypt & enter"
              )}
            </button>

            {onModeChange ? (
              <div className="mt-8 flex flex-wrap items-center justify-center gap-2 border-t border-white/10 pt-6">
                <span className="w-full text-center text-[10px] uppercase tracking-wider text-zinc-600">
                  Leave vault
                </span>
                <button
                  type="button"
                  onClick={() => onModeChange("workspace")}
                  className="rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-[11px] text-zinc-300 hover:border-cyan-500/30 hover:bg-cyan-500/10 hover:text-cyan-100"
                >
                  Workspace
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange("finance")}
                  className="rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-[11px] text-zinc-300 hover:border-cyan-500/30 hover:bg-cyan-500/10 hover:text-cyan-100"
                >
                  Finance
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <>
          <div className="absolute left-3 right-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/20 bg-black/70 px-3 py-1.5 text-xs backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span className="text-cyan-200/90">Unlocked</span>
              <button
                type="button"
                onClick={lock}
                className="text-zinc-400 hover:text-zinc-200"
              >
                Lock
              </button>
            </div>
            {onModeChange ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onModeChange("workspace")}
                  className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-zinc-300 hover:border-cyan-500/35 hover:text-cyan-100"
                >
                  Workspace
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange("finance")}
                  className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-zinc-300 hover:border-cyan-500/35 hover:text-cyan-100"
                >
                  Finance
                </button>
              </div>
            ) : null}
          </div>
          <VaultBoard
            key={canvasRecordId ?? "new-board"}
            masterPassword={masterPassword}
            canvasRecordId={canvasRecordId}
            initialCanvas={canvasInitial}
            onCanvasRecordId={(id) => setCanvasRecordId(id)}
            onAttachToNextMessage={onAttachToNextMessage}
            onToast={(msg) => setToast(msg)}
          />
        </>
      )}
    </div>
  );
}
