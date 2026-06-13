"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
} from "@xyflow/react";
import { nanoid } from "nanoid";
import {
  BottomBar,
  type ChatMessage,
  type ChatSummary,
  type MarkMode,
} from "./BottomBar";
import { WorkspaceCanvas } from "./WorkspaceCanvas";
import { WorkspaceToolbar } from "./WorkspaceToolbar";
import { FinanceOverview } from "./FinanceOverview";
import { DataVault } from "./DataVault";
import { MarkIdlePresence } from "./MarkIdlePresence";
import { MarkSettingsModal } from "./MarkSettingsModal";
import {
  MarkUpdateNodeContext,
  MarkWorkspaceIdContext,
} from "./mark-workspace-context";
import type { WorkspaceAddNodeKind } from "./WorkspaceToolbar";
import { applyMarkActions } from "@/lib/mark-actions";
import { buildWorkspaceSummary } from "@/lib/workspace-summary";
import { workspaceGraphSchema } from "@/lib/workspace-schema";
import type { XYPosition } from "@xyflow/react";

function speakBrowserVoice(text: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const synth = window.speechSynthesis;
  if (!synth) return Promise.resolve();
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text.slice(0, 4000));
  u.rate = 1;
  u.pitch = 1;
  const voices = synth.getVoices();
  const pick =
    voices.find((v) => v.lang.toLowerCase().startsWith("en-us")) ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ??
    voices[0];
  if (pick) u.voice = pick;
  return new Promise((resolve) => {
    u.onend = () => resolve();
    u.onerror = () => resolve();
    synth.speak(u);
  });
}

function MarkAppInner() {
  const [mode, setMode] = useState<MarkMode>("workspace");
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversations, setConversations] = useState<ChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [chatBusy, setChatBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [barMinimized, setBarMinimized] = useState(false);
  const [pendingVaultContext, setPendingVaultContext] = useState<string | null>(
    null,
  );
  const [toast, setToast] = useState<string | null>(null);
  const [canRejectAi, setCanRejectAi] = useState(false);
  const [markSpeaking, setMarkSpeaking] = useState(false);
  const undoRef = useRef<{ nodes: Node[]; edges: Edge[] } | null>(null);
  const workspaceFileRef = useRef<HTMLInputElement>(null);
  const refreshConversations = useCallback(async () => {
    const res = await fetch("/api/chats");
    if (!res.ok) return;
    const data = (await res.json()) as { conversations: ChatSummary[] };
    setConversations(data.conversations);
    return data.conversations;
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await fetch("/api/chats");
      if (!res.ok || cancelled) return;
      const data = (await res.json()) as { conversations: ChatSummary[] };
      let list = data.conversations;
      if (!list.length) {
        const r = await fetch("/api/chats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Main" }),
        });
        if (!r.ok || cancelled) return;
        const res2 = await fetch("/api/chats");
        if (!res2.ok || cancelled) return;
        list = ((await res2.json()) as { conversations: ChatSummary[] }).conversations;
      }
      if (cancelled) return;
      setConversations(list);
      const first = list[0];
      if (first) setActiveChatId(first.id);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activeChatId) return;
    let cancelled = false;
    void (async () => {
      const res = await fetch(`/api/chats/${activeChatId}`);
      if (!res.ok || cancelled) return;
      const body = (await res.json()) as {
        messages: { role: string; content: string }[];
      };
      if (cancelled) return;
      setMessages(
        body.messages
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          })),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [activeChatId]);

  const dismissToast = useCallback(() => {
    setToast(null);
    setCanRejectAi(false);
    undoRef.current = null;
  }, []);

  const rejectLastAi = useCallback(() => {
    if (!undoRef.current) return;
    setNodes(undoRef.current.nodes);
    setEdges(undoRef.current.edges);
    undoRef.current = null;
    setCanRejectAi(false);
    setToast("Reverted last MARK workspace changes.");
  }, [setEdges, setNodes]);

  useEffect(() => {
    if (!workspaceId) {
      setNodes([]);
      setEdges([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      setWorkspaceBusy(true);
      try {
        const res = await fetch(`/api/workspaces/${workspaceId}`);
        if (!res.ok) return;
        const data = (await res.json()) as { graph: unknown };
        const parsed = workspaceGraphSchema.safeParse(data.graph);
        if (!parsed.success || cancelled) return;
        setNodes(parsed.data.nodes as Node[]);
        setEdges(parsed.data.edges as Edge[]);
      } finally {
        if (!cancelled) setWorkspaceBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workspaceId, setEdges, setNodes]);

  const saveWorkspace = useCallback(async () => {
    if (!workspaceId) return;
    setWorkspaceBusy(true);
    try {
      await fetch(`/api/workspaces/${workspaceId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          graph: { nodes, edges },
        }),
      });
      setToast("Workspace saved.");
      setCanRejectAi(false);
      undoRef.current = null;
    } catch {
      setToast("Save failed.");
    } finally {
      setWorkspaceBusy(false);
    }
  }, [workspaceId, nodes, edges]);

  const newWorkspace = useCallback(async () => {
    setWorkspaceBusy(true);
    try {
      const name = `Workspace ${new Date().toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`;
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { id: string };
      setWorkspaceId(data.id);
      setNodes([]);
      setEdges([]);
      setToast("New workspace created.");
      setCanRejectAi(false);
      undoRef.current = null;
    } finally {
      setWorkspaceBusy(false);
    }
  }, [setEdges, setNodes]);

  const deleteWorkspace = useCallback(async () => {
    if (!workspaceId) return;
    if (!confirm("Delete this workspace and its uploads?")) return;
    setWorkspaceBusy(true);
    try {
      await fetch(`/api/workspaces/${workspaceId}`, { method: "DELETE" });
      setWorkspaceId(null);
      setNodes([]);
      setEdges([]);
      setToast("Workspace deleted.");
    } finally {
      setWorkspaceBusy(false);
    }
  }, [workspaceId, setEdges, setNodes]);

  const updateNodeData = useCallback(
    (nodeId: string, patch: Record<string, unknown>) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === nodeId
            ? { ...n, data: { ...(n.data as Record<string, unknown>), ...patch } }
            : n,
        ),
      );
    },
    [setNodes],
  );

  const addNodeAt = useCallback(
    (t: WorkspaceAddNodeKind, position: XYPosition) => {
      if (!workspaceId) {
        setToast("Select a workspace first.");
        return;
      }
      const id = nanoid();
      let data: Record<string, unknown>;
      switch (t) {
        case "text":
          data = { label: "Note", content: "" };
          break;
        case "idea":
          data = { label: "Idea", content: "" };
          break;
        case "prompt":
          data = { label: "Prompt", content: "" };
          break;
        case "link":
          data = { label: "Link", content: "", url: "https://" };
          break;
        case "image":
          data = { label: "Image", url: "" };
          break;
        case "video":
          data = { label: "Video", url: "" };
          break;
        default:
          data = { label: "Note", content: "" };
      }
      setNodes((nds) => [
        ...nds,
        {
          id,
          type: t,
          position,
          data,
        },
      ]);
    },
    [workspaceId, setNodes],
  );

  const addNode = useCallback(
    (t: WorkspaceAddNodeKind) => {
      addNodeAt(t, {
        x: 220 + Math.random() * 160,
        y: 160 + Math.random() * 120,
      });
    },
    [addNodeAt],
  );

  const onWorkspaceFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !workspaceId) return;
      setWorkspaceBusy(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("filename", file.name);
        const res = await fetch(`/api/workspaces/${workspaceId}/upload`, {
          method: "POST",
          body: fd,
        });
        if (!res.ok) {
          setToast("Upload failed.");
          return;
        }
        const meta = (await res.json()) as {
          id: string;
          originalName: string;
          mimeType: string;
        };
        const nid = nanoid();
        setNodes((nds) => [
          ...nds,
          {
            id: nid,
            type: "file",
            position: {
              x: 260 + Math.random() * 140,
              y: 200 + Math.random() * 100,
            },
            data: {
              label: meta.originalName,
              fileName: meta.originalName,
              fileId: meta.id,
              mimeType: meta.mimeType,
            },
          },
        ]);
        setToast("File uploaded to canvas.");
        setCanRejectAi(false);
        undoRef.current = null;
      } finally {
        setWorkspaceBusy(false);
      }
    },
    [workspaceId, setNodes],
  );

  const playTts = useCallback(async (text: string) => {
    const clip = text.slice(0, 4500);
    const fallbackBrowser = async (toastMsg?: string) => {
      await speakBrowserVoice(clip);
      if (toastMsg) {
        setToast(toastMsg.length > 180 ? `${toastMsg.slice(0, 177)}…` : toastMsg);
      }
    };
    setMarkSpeaking(true);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: clip }),
      });
      const ct = res.headers.get("content-type") ?? "";
      if (res.ok && ct.includes("audio")) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        await new Promise<void>((resolve) => {
          audio.onended = () => {
            URL.revokeObjectURL(url);
            resolve();
          };
          audio.onerror = () => {
            URL.revokeObjectURL(url);
            resolve();
          };
          void audio.play().catch(() => {
            URL.revokeObjectURL(url);
            resolve();
          });
        });
        return;
      }
      let detail: string | undefined;
      let useBrowser = false;
      if (ct.includes("application/json")) {
        try {
          const j = (await res.json()) as {
            error?: string;
            detail?: string;
            useBrowserTts?: boolean;
            elevenlabsStatus?: number;
          };
          detail = j.detail;
          useBrowser = Boolean(j.useBrowserTts);
        } catch {
          /* ignore */
        }
      }
      if (useBrowser || res.status === 503 || res.status === 502) {
        const elMsg =
          res.status === 503
            ? "Using browser voice. Add ELEVENLABS_API_KEY to .env and restart the server."
            : detail
              ? `Using browser voice. ElevenLabs said: ${detail.slice(0, 220)}${detail.length > 220 ? "…" : ""}`
              : "Using browser voice (ElevenLabs failed — check Settings / .env and restart).";
        await fallbackBrowser(elMsg);
        return;
      }
      await fallbackBrowser(detail ?? `Voice failed (HTTP ${res.status}) — trying browser.`);
    } catch {
      await speakBrowserVoice(clip);
      setToast("Using browser voice (network error).");
    } finally {
      setMarkSpeaking(false);
    }
  }, []);

  const persistMessage = useCallback(
    async (conversationId: string, role: "user" | "assistant", content: string) => {
      await fetch(`/api/chats/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, content }),
      });
    },
    [],
  );

  const selectConversation = useCallback((id: string) => {
    setActiveChatId(id);
  }, []);

  const newConversation = useCallback(async () => {
    const res = await fetch("/api/chats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "New chat" }),
    });
    if (!res.ok) return;
    const { id } = (await res.json()) as { id: string };
    await refreshConversations();
    setActiveChatId(id);
    setMessages([]);
  }, [refreshConversations]);

  const onSend = useCallback(
    async (
      text: string,
      images: { mimeType: string; dataBase64: string }[],
    ) => {
      const convId = activeChatId;
      if (!convId) {
        setToast("Chat not ready — try again in a moment.");
        return;
      }
      const vaultBlock = pendingVaultContext;
      setPendingVaultContext(null);
      const userContent = vaultBlock ? `${vaultBlock}\n\n---\n\n${text}` : text;
      const priorLen = messages.length;
      const apiMessages = [
        ...messages,
        { role: "user" as const, content: userContent },
      ];
      setMessages([...messages, { role: "user", content: text }]);
      setChatBusy(true);
      await persistMessage(convId, "user", userContent);
      try {
        const workspaceSummary =
          mode === "workspace" && workspaceId
            ? buildWorkspaceSummary(nodes)
            : undefined;
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: apiMessages,
            workspaceSummary,
            images: images.length ? images : undefined,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          const errText = `Error: ${(err as { error?: string }).error ?? res.statusText}`;
          setMessages((m) => [...m, { role: "assistant", content: errText }]);
          await persistMessage(convId, "assistant", errText);
          return;
        }
        const data = (await res.json()) as {
          message: string;
          actions: unknown;
        };
        setMessages((m) => [...m, { role: "assistant", content: data.message }]);
        await persistMessage(convId, "assistant", data.message);
        if (priorLen === 0) {
          const t = text.trim().slice(0, 72) || "Chat";
          await fetch(`/api/chats/${convId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: t }),
          });
          await refreshConversations();
        }
        if (
          mode === "workspace" &&
          workspaceId &&
          Array.isArray(data.actions) &&
          data.actions.length
        ) {
          undoRef.current = { nodes: [...nodes], edges: [...edges] };
          const next = applyMarkActions(nodes, edges, data.actions);
          setNodes(next.nodes);
          setEdges(next.edges);
          setToast(`Applied ${data.actions.length} workspace action(s).`);
          setCanRejectAi(true);
        }
        if (!data.message.startsWith("Error:")) {
          void playTts(data.message);
        }
      } catch (e) {
        const errText = `Error: ${e instanceof Error ? e.message : "request failed"}`;
        setMessages((m) => [...m, { role: "assistant", content: errText }]);
        await persistMessage(convId, "assistant", errText);
      } finally {
        setChatBusy(false);
      }
    },
    [
      activeChatId,
      pendingVaultContext,
      messages,
      mode,
      workspaceId,
      nodes,
      edges,
      playTts,
      persistMessage,
      refreshConversations,
      setNodes,
      setEdges,
    ],
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }, []);

  const showChatBar = mode !== "data";
  const mainBottomPad = !showChatBar
    ? "pb-4"
    : barMinimized
      ? "pb-16"
      : "pb-52";

  return (
    <MarkUpdateNodeContext.Provider value={updateNodeData}>
      <MarkWorkspaceIdContext.Provider value={workspaceId}>
      <div className="flex h-dvh flex-col bg-[#030711] text-zinc-100">
        <div
          className={`min-h-0 flex-1 relative transition-[padding] duration-200 ${mainBottomPad} ${
            mode === "data"
              ? "bg-[#040a08]"
              : mode === "finance"
                ? "bg-[#030711]"
                : "bg-[#050812]"
          }`}
        >
          <input
            ref={workspaceFileRef}
            type="file"
            className="hidden"
            onChange={onWorkspaceFile}
          />
          {mode === "workspace" ? (
            <>
              <WorkspaceToolbar
                workspaceId={workspaceId}
                onSelectWorkspace={setWorkspaceId}
                onNewWorkspace={() => void newWorkspace()}
                onSave={() => void saveWorkspace()}
                onDelete={() => void deleteWorkspace()}
                onAddNode={addNode}
                onUploadClick={() => workspaceFileRef.current?.click()}
                busy={workspaceBusy}
              />
              <WorkspaceCanvas
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                setEdges={setEdges}
              />
              {!workspaceId ? (
                <MarkIdlePresence speaking={markSpeaking} />
              ) : null}
            </>
          ) : null}
          {mode === "finance" ? <FinanceOverview /> : null}
          {mode === "data" ? (
            <DataVault
              onAttachToNextMessage={(t) => setPendingVaultContext(t)}
              onModeChange={setMode}
            />
          ) : null}
          {!showChatBar && toast ? (
            <div className="pointer-events-auto absolute left-1/2 top-3 z-40 w-[min(100%,28rem)] -translate-x-1/2 rounded-xl border border-cyan-500/30 bg-[#0a1520]/95 px-3 py-2 text-xs text-cyan-50 shadow-lg backdrop-blur-md">
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0">{toast}</span>
                <div className="flex shrink-0 gap-2">
                  {canRejectAi ? (
                    <button
                      type="button"
                      onClick={rejectLastAi}
                      className="text-amber-200 hover:text-amber-100 underline-offset-2 hover:underline"
                    >
                      Revert
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={dismissToast}
                    className="text-zinc-400 hover:text-zinc-200"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
        {showChatBar ? (
          <BottomBar
            mode={mode}
            onModeChange={setMode}
            messages={messages}
            onSend={onSend}
            busy={chatBusy}
            pendingVaultNote={Boolean(pendingVaultContext)}
            onLogout={logout}
            toast={toast}
            onDismissToast={dismissToast}
            onRejectLastAi={rejectLastAi}
            canRejectAi={canRejectAi}
            conversations={conversations}
            activeChatId={activeChatId}
            onSelectConversation={selectConversation}
            onNewConversation={() => void newConversation()}
            onPlayVoice={playTts}
            barMinimized={barMinimized}
            onToggleBarMinimize={() => setBarMinimized((v) => !v)}
          />
        ) : null}
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="pointer-events-auto fixed z-[65] flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-[#0a1020]/95 text-zinc-200 shadow-lg backdrop-blur-md transition-colors hover:border-cyan-500/40 hover:bg-cyan-500/10 hover:text-cyan-100 bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] right-[max(0.75rem,env(safe-area-inset-right,0px))]"
          title="Settings"
          aria-label="Open settings"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 0 1 0 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 0 1 0-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869L9.594 3.94z" />
            <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
          </svg>
        </button>
        <MarkSettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </div>
      </MarkWorkspaceIdContext.Provider>
    </MarkUpdateNodeContext.Provider>
  );
}

export function MarkApp() {
  return (
    <ReactFlowProvider>
      <MarkAppInner />
    </ReactFlowProvider>
  );
}
