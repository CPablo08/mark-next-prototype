"use client";

import { useRef, useState } from "react";
import { ChatMarkdown } from "./ChatMarkdown";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type ChatSummary = {
  id: string;
  title: string;
  updatedAt: string | null;
};

export type MarkMode = "workspace" | "finance" | "data";

type Props = {
  mode: MarkMode;
  onModeChange: (m: MarkMode) => void;
  messages: ChatMessage[];
  onSend: (text: string, images: { mimeType: string; dataBase64: string }[]) => void;
  busy: boolean;
  pendingVaultNote: boolean;
  onLogout: () => void;
  toast: string | null;
  onDismissToast: () => void;
  onRejectLastAi: () => void;
  canRejectAi: boolean;
  conversations: ChatSummary[];
  activeChatId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onPlayVoice: (text: string) => void | Promise<void>;
  barMinimized: boolean;
  onToggleBarMinimize: () => void;
};

function ModeIcon({
  active,
  label,
  children,
  onClick,
}: {
  active: boolean;
  label: string;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      onClick={onClick}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
        active
          ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.1)]"
          : "border-white/10 bg-black/40 text-zinc-400 hover:border-white/20 hover:text-zinc-200"
      }`}
    >
      {children}
    </button>
  );
}

function FinanceIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M5 20V12M5 12V9M9 4v4M9 8v12M13 20V15M13 15V10M17 20V6M17 6V3" />
    </svg>
  );
}

export function BottomBar({
  mode,
  onModeChange,
  messages,
  onSend,
  busy,
  pendingVaultNote,
  onLogout,
  toast,
  onDismissToast,
  onRejectLastAi,
  canRejectAi,
  conversations,
  activeChatId,
  onSelectConversation,
  onNewConversation,
  onPlayVoice,
  barMinimized,
  onToggleBarMinimize,
}: Props) {
  const [input, setInput] = useState("");
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [chatsOpen, setChatsOpen] = useState(false);
  const [voiceBusyIdx, setVoiceBusyIdx] = useState<number | null>(null);
  const imgRef = useRef<HTMLInputElement>(null);
  const [pendingImages, setPendingImages] = useState<
    { mimeType: string; dataBase64: string }[]
  >([]);

  const readFileAsB64 = (file: File) =>
    new Promise<{ mimeType: string; dataBase64: string }>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const res = String(r.result ?? "");
        const idx = res.indexOf(",");
        const dataBase64 = idx >= 0 ? res.slice(idx + 1) : res;
        resolve({ mimeType: file.type || "application/octet-stream", dataBase64 });
      };
      r.onerror = () => reject(new Error("read failed"));
      r.readAsDataURL(file);
    });

  const playOne = async (text: string, idx: number) => {
    setVoiceBusyIdx(idx);
    try {
      await onPlayVoice(text);
    } finally {
      setVoiceBusyIdx(null);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 sm:px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1">
      <div className="pointer-events-auto w-full max-w-3xl rounded-2xl border border-white/12 bg-[#050a14]/95 shadow-[0_4px_24px_rgba(0,0,0,0.45)] backdrop-blur-xl">
        {toast ? (
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2 text-xs text-cyan-50">
            <span className="min-w-0">{toast}</span>
            <div className="flex shrink-0 gap-2">
              {canRejectAi ? (
                <button
                  type="button"
                  onClick={onRejectLastAi}
                  className="text-amber-200 hover:text-amber-100 underline-offset-2 hover:underline"
                >
                  Revert
                </button>
              ) : null}
              <button type="button" onClick={onDismissToast} className="text-zinc-400 hover:text-zinc-200">
                Dismiss
              </button>
            </div>
          </div>
        ) : null}

        {barMinimized ? (
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="flex items-center gap-1">
              <ModeIcon
                active={mode === "workspace"}
                label="Workspace"
                onClick={() => onModeChange("workspace")}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M4 5h7v7H4V5zM13 5h7v4h-7V5zM13 11h7v8h-7v-8zM4 14h7v5H4v-5z" />
                </svg>
              </ModeIcon>
              <ModeIcon active={mode === "finance"} label="Finance" onClick={() => onModeChange("finance")}>
                <FinanceIcon />
              </ModeIcon>
              <ModeIcon active={mode === "data"} label="Vault" onClick={() => onModeChange("data")}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <ellipse cx="12" cy="6" rx="8" ry="3" />
                  <path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6" />
                  <path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
                </svg>
              </ModeIcon>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleBarMinimize}
                className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-100 hover:bg-cyan-500/20"
              >
                Expand bar
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="text-[11px] text-zinc-500 hover:text-zinc-300"
              >
                Log out
              </button>
            </div>
          </div>
        ) : null}

        {!barMinimized ? (
        <div className="relative px-2 pb-2 pt-2">
          {(chatsOpen || messagesOpen) ? (
            <div className="absolute bottom-full left-2 right-2 z-10 mb-2 flex max-h-[min(50dvh,320px)] gap-2">
              {chatsOpen ? (
                <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-white/12 bg-[#070d18]/98 shadow-2xl backdrop-blur-xl">
                  <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
                    <span className="text-[11px] uppercase tracking-wider text-zinc-500">Chats</span>
                    <button
                      type="button"
                      onClick={() => {
                        onNewConversation();
                        setChatsOpen(false);
                      }}
                      className="text-[11px] text-cyan-300 hover:text-cyan-200"
                    >
                      + New
                    </button>
                  </div>
                  <ul className="max-h-40 overflow-y-auto py-1">
                    {conversations.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(c.id);
                            setChatsOpen(false);
                          }}
                          className={`flex w-full flex-col items-start px-3 py-2 text-left text-xs transition-colors ${
                            c.id === activeChatId
                              ? "bg-cyan-500/15 text-cyan-50"
                              : "text-zinc-300 hover:bg-white/5"
                          }`}
                        >
                          <span className="line-clamp-1 font-medium">{c.title}</span>
                          <span className="text-[10px] text-zinc-500">
                            {c.updatedAt ? new Date(c.updatedAt).toLocaleString() : ""}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {messagesOpen ? (
                <div className="min-w-0 flex-[1.4] overflow-hidden rounded-xl border border-white/12 bg-[#070d18]/98 shadow-2xl backdrop-blur-xl">
                  <div className="border-b border-white/10 px-3 py-2">
                    <span className="text-[11px] uppercase tracking-wider text-zinc-500">Transcript</span>
                  </div>
                  <div className="max-h-40 space-y-2 overflow-y-auto px-2 py-2">
                    {messages.length === 0 ? (
                      <p className="px-1 text-center text-[11px] text-zinc-500">No messages yet.</p>
                    ) : (
                      messages.map((m, i) => (
                        <div
                          key={i}
                          className={`rounded-lg px-2 py-1.5 ${
                            m.role === "user"
                              ? "border border-cyan-500/15 bg-cyan-500/[0.06]"
                              : "border border-white/10 bg-white/[0.03]"
                          }`}
                        >
                          <div className="mb-0.5 text-[9px] uppercase tracking-wider text-zinc-500">
                            {m.role === "user" ? "You" : "MARK"}
                          </div>
                          {m.role === "assistant" ? (
                            <div className="max-h-32 overflow-y-auto text-[11px] leading-snug">
                              <ChatMarkdown text={m.content} />
                              {!m.content.startsWith("Error:") ? (
                                <button
                                  type="button"
                                  disabled={voiceBusyIdx !== null}
                                  onClick={() => void playOne(m.content, i)}
                                  className="mt-1 text-[10px] text-cyan-400/90 hover:underline disabled:opacity-40"
                                >
                                  {voiceBusyIdx === i ? "Playing…" : "Speak again"}
                                </button>
                              ) : null}
                            </div>
                          ) : (
                            <div className="whitespace-pre-wrap text-[11px] text-cyan-50/90">{m.content}</div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1">
              <ModeIcon
                active={mode === "workspace"}
                label="Workspace"
                onClick={() => onModeChange("workspace")}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M4 5h7v7H4V5zM13 5h7v4h-7V5zM13 11h7v8h-7v-8zM4 14h7v5H4v-5z" />
                </svg>
              </ModeIcon>
              <ModeIcon active={mode === "finance"} label="Finance" onClick={() => onModeChange("finance")}>
                <FinanceIcon />
              </ModeIcon>
              <ModeIcon active={mode === "data"} label="Vault" onClick={() => onModeChange("data")}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <ellipse cx="12" cy="6" rx="8" ry="3" />
                  <path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6" />
                  <path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
                </svg>
              </ModeIcon>
            </div>

            <span className="h-6 w-px bg-white/10" />

            <button
              type="button"
              onClick={() => {
                setMessagesOpen((o) => !o);
                setChatsOpen(false);
              }}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
                messagesOpen ? "bg-cyan-500/20 text-cyan-100" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
              }`}
            >
              Messages
            </button>
            <button
              type="button"
              onClick={() => {
                setChatsOpen((o) => !o);
                setMessagesOpen(false);
              }}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
                chatsOpen ? "bg-cyan-500/20 text-cyan-100" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
              }`}
            >
              Chats{conversations.length ? ` · ${conversations.length}` : ""}
            </button>

            {pendingVaultNote ? (
              <span className="text-[10px] text-cyan-300/90">Vault → next</span>
            ) : null}

            <button
              type="button"
              onClick={onToggleBarMinimize}
              className="text-[11px] text-zinc-500 hover:text-zinc-300"
              title="Minimize bar"
            >
              Minimize
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="ml-auto text-[11px] text-zinc-500 hover:text-zinc-300"
            >
              Log out
            </button>
          </div>

          <div className="mt-2 flex items-end gap-1.5">
            <input
              ref={imgRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={async (e) => {
                const files = e.target.files;
                if (!files?.length) return;
                const next: { mimeType: string; dataBase64: string }[] = [];
                for (const f of Array.from(files)) {
                  try {
                    next.push(await readFileAsB64(f));
                  } catch {
                    /* skip */
                  }
                }
                setPendingImages((p) => [...p, ...next].slice(0, 4));
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => imgRef.current?.click()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-black/50 text-zinc-300 hover:bg-white/5"
              title="Images"
            >
              +
            </button>
            <textarea
              rows={1}
              placeholder="Message MARK…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (!busy && input.trim()) {
                    onSend(input.trim(), pendingImages);
                    setInput("");
                    setPendingImages([]);
                  }
                }
              }}
              className="min-h-[36px] max-h-24 flex-1 resize-y rounded-lg border border-white/10 bg-black/50 px-2.5 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-cyan-500/35"
            />
            <button
              type="button"
              disabled={busy || !input.trim()}
              onClick={() => {
                if (!input.trim()) return;
                onSend(input.trim(), pendingImages);
                setInput("");
                setPendingImages([]);
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-500/90 text-sm font-semibold text-black hover:bg-cyan-400 disabled:opacity-40"
              title="Send"
            >
              ↑
            </button>
          </div>

          {pendingImages.length ? (
            <div className="mt-1 text-[10px] text-zinc-500">
              {pendingImages.length} image(s) queued ·{" "}
              <button type="button" className="text-cyan-400 hover:underline" onClick={() => setPendingImages([])}>
                clear
              </button>
            </div>
          ) : null}

          {busy ? (
            <div className="mt-1 flex items-center gap-1.5 text-[10px] text-cyan-200/75">
              <span className="inline-block h-1 w-1 animate-pulse rounded-full bg-cyan-400" />
              Thinking…
            </div>
          ) : null}
        </div>
        ) : null}
      </div>
    </div>
  );
}
