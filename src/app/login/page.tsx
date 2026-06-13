"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        setErr(j.error ?? "Login failed");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setErr("Network error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center bg-[#030711] px-4">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-black/50 p-8 backdrop-blur-md shadow-[0_0_40px_rgba(34,211,238,0.06)]">
        <h1 className="text-xl font-medium tracking-tight text-zinc-100">MARK</h1>
        <p className="text-xs text-zinc-500 mt-1 mb-6">
          Machine-Augmented Reasoning &amp; Knowledgebase
        </p>
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-xs text-zinc-400">
            App password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/60 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:ring-1 focus:ring-cyan-500/50"
              autoComplete="current-password"
            />
          </label>
          {err ? (
            <p className="text-xs text-red-300/90">{err}</p>
          ) : null}
          <button
            type="submit"
            disabled={busy || !password}
            className="w-full rounded-xl bg-cyan-500/90 py-2.5 text-sm font-medium text-black hover:bg-cyan-400 disabled:opacity-40"
          >
            {busy ? "Signing in…" : "Enter"}
          </button>
        </form>
      </div>
    </div>
  );
}
