"use client";

import { Handle, Position, type NodeProps, useReactFlow } from "@xyflow/react";
import { useCallback } from "react";

function shell(
  selected: boolean,
  border: string,
  title: string,
  children: React.ReactNode,
) {
  return (
    <div
      className={`min-w-[180px] max-w-[320px] rounded-xl border px-3 py-2 backdrop-blur-sm ${
        selected
          ? "ring-2 ring-emerald-400/60 shadow-[0_0_20px_rgba(52,211,153,0.12)]"
          : "border-white/10"
      } bg-black/50 ${border}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-0 !bg-emerald-400/90"
      />
      <div className="mb-1 text-[10px] uppercase tracking-[0.2em] text-emerald-200/60">{title}</div>
      {children}
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-0 !bg-emerald-400/90"
      />
    </div>
  );
}

export function VaultTextNode(props: NodeProps) {
  const { id, data, selected } = props;
  const { updateNodeData } = useReactFlow();
  const label = String(data.label ?? "Note");
  const content = String(data.content ?? "");

  const setLabel = useCallback(
    (v: string) => {
      updateNodeData(id, { label: v });
    },
    [id, updateNodeData],
  );

  const setContent = useCallback(
    (v: string) => {
      updateNodeData(id, { content: v });
    },
    [id, updateNodeData],
  );

  return shell(selected, "border-emerald-500/30", "Text", (
    <div className="space-y-2">
      <input
        className="w-full rounded border border-white/10 bg-black/40 px-2 py-1 text-xs text-zinc-200 outline-none focus:ring-1 focus:ring-emerald-500/40"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
      />
      <textarea
        rows={4}
        className="w-full resize-y rounded border border-white/10 bg-black/40 px-2 py-1.5 text-xs leading-relaxed text-zinc-300 outline-none focus:ring-1 focus:ring-emerald-500/40"
        placeholder="Private note…"
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />
    </div>
  ));
}

export function VaultImageNode(props: NodeProps) {
  const { id, data, selected } = props;
  const { updateNodeData } = useReactFlow();
  const url = String(data.dataUrl ?? "");
  const caption = String(data.caption ?? "");

  return shell(selected, "border-sky-500/35", "Image", (
    <div className="space-y-2">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          className="max-h-40 w-full rounded-lg object-contain"
        />
      ) : (
        <div className="rounded-lg border border-dashed border-white/15 py-6 text-center text-[11px] text-zinc-500">
          No image data
        </div>
      )}
      <input
        className="w-full rounded border border-white/10 bg-black/40 px-2 py-1 text-[11px] text-zinc-300 outline-none focus:ring-1 focus:ring-sky-500/40"
        placeholder="Caption"
        value={caption}
        onChange={(e) => updateNodeData(id, { caption: e.target.value })}
      />
    </div>
  ));
}

export const vaultNodeTypes = {
  vaultText: VaultTextNode,
  vaultImage: VaultImageNode,
};
