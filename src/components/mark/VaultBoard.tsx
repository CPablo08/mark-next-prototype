"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Panel,
  ReactFlow,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { nanoid } from "nanoid";
import {
  VAULT_CANVAS_TAG,
  encryptVaultRecord,
  type VaultRecordPlain,
} from "@/lib/crypto/vault-client";
import { vaultNodeTypes } from "./vault-nodes";

const MAX_IMAGE_BYTES = 2_500_000;

type Props = {
  masterPassword: string;
  canvasRecordId: string | null;
  initialCanvas: VaultRecordPlain["canvas"] | null;
  onCanvasRecordId: (id: string) => void;
  onAttachToNextMessage: (text: string) => void;
  onToast: (msg: string) => void;
};

function VaultChrome({
  busy,
  onSave,
  onAddText,
  onPickImage,
  onAttachToNextMessage,
  onToast,
}: {
  busy: boolean;
  onSave: () => void;
  onAddText: () => void;
  onPickImage: () => void;
  onAttachToNextMessage: (text: string) => void;
  onToast: (msg: string) => void;
}) {
  const rf = useReactFlow();
  const attach = useCallback(() => {
    const selected = rf.getNodes().filter((n) => n.selected);
    if (!selected.length) {
      onToast("Select nodes on the board (click to select).");
      return;
    }
    const parts: string[] = [];
    for (const n of selected) {
      if (n.type === "vaultText") {
        const d = n.data as Record<string, unknown>;
        parts.push(
          `### Vault text\n**${String(d.label ?? "Note")}**\n${String(d.content ?? "")}`,
        );
      } else if (n.type === "vaultImage") {
        const d = n.data as Record<string, unknown>;
        parts.push(
          `### Vault image\nCaption: ${String(d.caption ?? "")}\n(Image remains encrypted in vault.)`,
        );
      }
    }
    if (!parts.length) {
      onToast("Nothing to attach from selection.");
      return;
    }
    onAttachToNextMessage(parts.join("\n\n---\n\n"));
    onToast("Queued for next MARK message.");
  }, [rf, onAttachToNextMessage, onToast]);

  return (
    <Panel position="top-center" className="!m-0 !mt-3 w-[min(100%,48rem)] px-2">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-500/25 bg-black/75 px-3 py-2 shadow-lg backdrop-blur-md">
        <span className="text-xs font-medium text-emerald-100/90">Encrypted board</span>
        <span className="hidden h-4 w-px bg-white/10 sm:inline" />
        <button
          type="button"
          disabled={busy}
          onClick={onAddText}
          className="rounded-lg border border-white/15 px-2 py-1 text-xs text-zinc-200 hover:bg-white/5 disabled:opacity-40"
        >
          + Text
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onPickImage}
          className="rounded-lg border border-white/15 px-2 py-1 text-xs text-zinc-200 hover:bg-white/5 disabled:opacity-40"
        >
          + Image
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={attach}
          className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-xs text-cyan-100 hover:bg-cyan-500/20 disabled:opacity-40"
        >
          Attach selection
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onSave}
          className="rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3 py-1 text-xs text-emerald-50 hover:bg-emerald-500/25 disabled:opacity-40 sm:ml-auto"
        >
          Encrypt & save
        </button>
      </div>
    </Panel>
  );
}

export function VaultBoard({
  masterPassword,
  canvasRecordId,
  initialCanvas,
  onCanvasRecordId,
  onAttachToNextMessage,
  onToast,
}: Props) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [busy, setBusy] = useState(false);
  const imgRef = useRef<HTMLInputElement>(null);
  const loadedKey = useRef<string | null>(null);

  const loadKey = `${canvasRecordId ?? "new"}:${initialCanvas ? JSON.stringify(initialCanvas).length : 0}`;

  useEffect(() => {
    if (loadedKey.current === loadKey) return;
    loadedKey.current = loadKey;
    const c = initialCanvas;
    setNodes((c?.nodes?.length ? c.nodes : []) as Node[]);
    setEdges((c?.edges?.length ? c.edges : []) as Edge[]);
  }, [loadKey, initialCanvas, setNodes, setEdges]);

  const onConnect = useCallback(
    (params: Connection) =>
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            id: `ve-${params.source}-${params.target}-${Date.now()}`,
            style: { stroke: "rgba(52, 211, 153, 0.45)", strokeWidth: 1.5 },
          },
          eds,
        ),
      ),
    [setEdges],
  );

  const addText = useCallback(() => {
    setNodes((nds) => [
      ...nds,
      {
        id: nanoid(),
        type: "vaultText",
        position: { x: 180 + Math.random() * 120, y: 120 + Math.random() * 100 },
        data: { label: "Note", content: "" },
      },
    ]);
  }, [setNodes]);

  const onImageFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !file.type.startsWith("image/")) {
        onToast("Choose an image file.");
        return;
      }
      const buf = await file.arrayBuffer();
      if (buf.byteLength > MAX_IMAGE_BYTES) {
        onToast("Image too large for encrypted vault (try under ~2.5MB).");
        return;
      }
      const b64 = btoa(
        new Uint8Array(buf).reduce((s, b) => s + String.fromCharCode(b), ""),
      );
      const dataUrl = `data:${file.type};base64,${b64}`;
      setNodes((nds) => [
        ...nds,
        {
          id: nanoid(),
          type: "vaultImage",
          position: { x: 200 + Math.random() * 100, y: 140 + Math.random() * 80 },
          data: { dataUrl, caption: file.name },
        },
      ]);
    },
    [setNodes, onToast],
  );

  const saveBoard = useCallback(async () => {
    setBusy(true);
    try {
      const plain: VaultRecordPlain = {
        title: "Vault board",
        body: "",
        tags: [VAULT_CANVAS_TAG],
        allowAi: false,
        canvas: {
          nodes: JSON.parse(JSON.stringify(nodes)) as unknown[],
          edges: JSON.parse(JSON.stringify(edges)) as unknown[],
        },
      };
      const enc = await encryptVaultRecord(masterPassword, plain);
      if (canvasRecordId) {
        const res = await fetch(`/api/vault/${canvasRecordId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(enc),
        });
        if (!res.ok) throw new Error("Save failed");
        onToast("Vault board encrypted & saved.");
      } else {
        const res = await fetch("/api/vault", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(enc),
        });
        if (!res.ok) throw new Error("Save failed");
        const { id } = (await res.json()) as { id: string };
        onCanvasRecordId(id);
        onToast("Vault board created & saved.");
      }
    } catch {
      onToast("Could not save vault board.");
    } finally {
      setBusy(false);
    }
  }, [masterPassword, nodes, edges, canvasRecordId, onCanvasRecordId, onToast]);

  return (
    <div className="absolute inset-0 bg-[#040a08]">
      <input ref={imgRef} type="file" accept="image/*" className="hidden" onChange={onImageFile} />
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={vaultNodeTypes}
        fitView
        minZoom={0.25}
        maxZoom={1.6}
        proOptions={{ hideAttribution: true }}
        className="!bg-transparent"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.35}
          color="rgba(74, 222, 128, 0.38)"
        />
        <VaultChrome
          busy={busy}
          onSave={() => void saveBoard()}
          onAddText={addText}
          onPickImage={() => imgRef.current?.click()}
          onAttachToNextMessage={onAttachToNextMessage}
          onToast={onToast}
        />
      </ReactFlow>
    </div>
  );
}
