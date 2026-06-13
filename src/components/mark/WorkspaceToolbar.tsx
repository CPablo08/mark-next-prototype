"use client";

import { useEffect, useState } from "react";
import { useLiveClock } from "./use-live-clock";

type Ws = { id: string; name: string; updatedAt: Date | null };

export type WorkspaceAddNodeKind =
  | "text"
  | "idea"
  | "prompt"
  | "link"
  | "image"
  | "video";

type Props = {
  workspaceId: string | null;
  onSelectWorkspace: (id: string) => void;
  onNewWorkspace: () => void;
  onSave: () => void;
  onDelete: () => void;
  onAddNode: (kind: WorkspaceAddNodeKind) => void;
  onUploadClick: () => void;
  busy?: boolean;
};

export function WorkspaceToolbar({
  workspaceId,
  onSelectWorkspace,
  onNewWorkspace,
  onSave,
  onDelete,
  onAddNode,
  onUploadClick,
  busy,
}: Props) {
  const [list, setList] = useState<Ws[]>([]);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [renameBusy, setRenameBusy] = useState(false);
  const { time } = useLiveClock(1000);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await fetch("/api/workspaces");
      if (!res.ok) return;
      const data = (await res.json()) as {
        workspaces: { id: string; name: string; updatedAt: string | null }[];
      };
      if (cancelled) return;
      setList(
        data.workspaces.map((w) => ({
          id: w.id,
          name: w.name,
          updatedAt: w.updatedAt ? new Date(w.updatedAt) : null,
        })),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  const currentName = list.find((w) => w.id === workspaceId)?.name ?? "";

  const applyRename = async () => {
    if (!workspaceId || !renameDraft.trim()) return;
    setRenameBusy(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: renameDraft.trim() }),
      });
      if (!res.ok) return;
      const name = renameDraft.trim();
      setList((prev) => prev.map((w) => (w.id === workspaceId ? { ...w, name } : w)));
      setRenameOpen(false);
    } finally {
      setRenameBusy(false);
    }
  };

  return (
    <div className="absolute left-3 right-3 top-3 z-10 flex flex-wrap items-start justify-between gap-2">
      <div className="flex max-w-[min(100%,56rem)] flex-col gap-2 rounded-xl border border-white/10 bg-black/55 px-3 py-2 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="max-w-[200px] rounded-lg border border-white/10 bg-black/60 px-2 py-1.5 text-xs text-zinc-200 outline-none focus:ring-1 focus:ring-cyan-500/50"
            value={workspaceId ?? ""}
            onChange={(e) => {
              const v = e.target.value;
              if (v) onSelectWorkspace(v);
            }}
          >
            <option value="">Select workspace…</option>
            {list.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          {workspaceId && !renameOpen ? (
            <button
              type="button"
              title="Rename workspace"
              onClick={() => {
                setRenameDraft(currentName);
                setRenameOpen(true);
              }}
              disabled={busy}
              className="rounded-lg border border-white/12 bg-white/5 px-2 py-1 text-[11px] text-zinc-300 hover:border-cyan-500/35 hover:text-cyan-100 disabled:opacity-40"
            >
              Rename
            </button>
          ) : null}
          {workspaceId && renameOpen ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void applyRename();
                  if (e.key === "Escape") setRenameOpen(false);
                }}
                className="min-w-[140px] max-w-[220px] rounded-lg border border-cyan-500/30 bg-black/60 px-2 py-1 text-xs text-zinc-100 outline-none focus:ring-1 focus:ring-cyan-500/50"
                placeholder="Workspace name"
                autoFocus
                aria-label="New workspace name"
              />
              <button
                type="button"
                onClick={() => void applyRename()}
                disabled={renameBusy || !renameDraft.trim()}
                className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 text-[11px] text-cyan-50 hover:bg-cyan-500/25 disabled:opacity-40"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setRenameOpen(false)}
                disabled={renameBusy}
                className="rounded-lg border border-white/10 px-2 py-1 text-[11px] text-zinc-400 hover:bg-white/5"
              >
                Cancel
              </button>
            </div>
          ) : null}
          <button
            type="button"
            onClick={onNewWorkspace}
            disabled={busy}
            className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-xs text-cyan-100 hover:bg-cyan-500/20 disabled:opacity-40"
          >
            New
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={!workspaceId || busy}
            className="rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-xs text-zinc-200 hover:bg-white/10 disabled:opacity-40"
          >
            Save
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={!workspaceId || busy}
            className="rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 text-xs text-red-200 hover:bg-red-500/20 disabled:opacity-40"
          >
            Delete
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/8 pt-2">
          <span className="mr-1 text-[10px] uppercase tracking-wider text-zinc-600">
            Add
          </span>
          <button
            type="button"
            onClick={() => onAddNode("text")}
            disabled={!workspaceId}
            className="rounded-lg border border-white/10 px-2 py-1 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-40"
          >
            + Text
          </button>
          <button
            type="button"
            onClick={() => onAddNode("idea")}
            disabled={!workspaceId}
            className="rounded-lg border border-white/10 px-2 py-1 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-40"
          >
            + Idea
          </button>
          <button
            type="button"
            onClick={() => onAddNode("prompt")}
            disabled={!workspaceId}
            className="rounded-lg border border-white/10 px-2 py-1 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-40"
          >
            + Prompt
          </button>
          <button
            type="button"
            onClick={() => onAddNode("link")}
            disabled={!workspaceId}
            className="rounded-lg border border-white/10 px-2 py-1 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-40"
          >
            + Link
          </button>
          <button
            type="button"
            onClick={() => onAddNode("image")}
            disabled={!workspaceId}
            className="rounded-lg border border-white/10 px-2 py-1 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-40"
          >
            + Image
          </button>
          <button
            type="button"
            onClick={() => onAddNode("video")}
            disabled={!workspaceId}
            className="rounded-lg border border-white/10 px-2 py-1 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-40"
          >
            + Video
          </button>
          <span className="mx-1 h-4 w-px bg-white/10" />
          <button
            type="button"
            onClick={onUploadClick}
            disabled={!workspaceId}
            className="rounded-lg border border-white/10 px-2 py-1 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-40"
          >
            Upload file
          </button>
        </div>
      </div>

      <div className="flex shrink-0 items-center rounded-xl border border-cyan-500/15 bg-[#060d1a]/80 px-3 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.35)] backdrop-blur-md">
        <div className="font-mono text-xs tabular-nums text-cyan-100/95 sm:text-sm">{time}</div>
      </div>
    </div>
  );
}
