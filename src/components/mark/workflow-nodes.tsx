"use client";

import { useState } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import {
  useMarkUpdateNode,
  useMarkWorkspaceId,
} from "./mark-workspace-context";
import {
  WorkspaceFileMediaBody,
  WorkspaceFileViewerModal,
} from "./WorkspaceFileMedia";
import { isSafeHttpUrl, videoEmbedFromUrl } from "@/lib/workspace-media";

function shell(
  selected: boolean,
  accent: string,
  title: string,
  children: React.ReactNode,
) {
  return (
    <div
      className={`min-w-[200px] max-w-[340px] rounded-xl border px-3 py-2 backdrop-blur-sm bg-black/40 ${
        selected
          ? "ring-2 ring-cyan-400/70 shadow-[0_0_20px_rgba(34,211,238,0.12)]"
          : "border-white/10"
      } ${accent}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-0 !bg-cyan-400/90"
      />
      <div className="mb-1 text-[10px] uppercase tracking-[0.2em] text-cyan-200/70">
        {title}
      </div>
      {children}
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-0 !bg-cyan-400/90"
      />
    </div>
  );
}

const fieldClass =
  "w-full rounded-md border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-cyan-500/40 focus:ring-1 focus:ring-cyan-500/30";

function EditableNote(props: NodeProps) {
  const update = useMarkUpdateNode();
  const { id, data, selected, type } = props;
  const d = data as Record<string, unknown>;
  const title = type === "idea" ? "Idea" : type === "prompt" ? "Prompt" : "Text";
  const accent =
    type === "idea"
      ? "border-amber-400/30"
      : type === "prompt"
        ? "border-violet-400/35"
        : "border-cyan-500/25";

  if (!update) {
    return shell(selected, accent, title, (
      <>
        <div className="text-sm font-medium text-zinc-100">{String(d.label || title)}</div>
        <div className="mt-1 max-h-36 overflow-y-auto whitespace-pre-wrap text-xs text-zinc-400">
          {String(d.content || "")}
        </div>
      </>
    ));
  }

  if (selected) {
    return shell(selected, accent, title, (
      <div className="flex flex-col gap-2">
        <input
          className={fieldClass}
          value={String(d.label ?? "")}
          onChange={(e) => update(id, { label: e.target.value })}
          placeholder="Title"
          aria-label="Node title"
        />
        <textarea
          className={`${fieldClass} min-h-[100px] resize-y font-sans leading-relaxed`}
          value={String(d.content ?? "")}
          onChange={(e) => update(id, { content: e.target.value })}
          placeholder="Write here…"
          aria-label="Node content"
        />
      </div>
    ));
  }

  return shell(selected, accent, title, (
    <>
      <div
        className={`text-sm font-medium ${
          type === "idea"
            ? "text-amber-50"
            : type === "prompt"
              ? "text-violet-100"
              : "text-zinc-100"
        }`}
      >
        {String(d.label || title)}
      </div>
      <div
        className={`mt-1 max-h-36 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed ${
          type === "idea"
            ? "text-amber-100/70"
            : type === "prompt"
              ? "font-mono text-violet-200/70"
              : "text-zinc-400"
        }`}
      >
        {String(d.content || "") || "— click to edit —"}
      </div>
    </>
  ));
}

export function TextNode(props: NodeProps) {
  return <EditableNote {...props} />;
}

export function IdeaNode(props: NodeProps) {
  return <EditableNote {...props} />;
}

export function PromptNode(props: NodeProps) {
  return <EditableNote {...props} />;
}

export function FileNode(props: NodeProps) {
  const update = useMarkUpdateNode();
  const workspaceId = useMarkWorkspaceId();
  const { data, selected, id } = props;
  const d = data as Record<string, unknown>;
  const fileId = d.fileId as string | undefined;
  const href =
    workspaceId && fileId
      ? `/api/workspaces/${workspaceId}/files/${fileId}`
      : undefined;
  const mimeType = String(d.mimeType || "application/octet-stream");
  const fileName = String(d.label || d.fileName || "File");
  const [viewerOpen, setViewerOpen] = useState(false);

  const previewBlock =
    href ? (
      <div className="mt-2 space-y-1.5">
        <div
          className="nodrag cursor-zoom-in overflow-hidden rounded-lg border border-white/10 bg-black/30"
          onDoubleClick={(e) => {
            e.stopPropagation();
            setViewerOpen(true);
          }}
          title="Double-click for fullscreen"
        >
          <WorkspaceFileMediaBody
            href={href}
            mimeType={mimeType}
            fileName={fileName}
            variant="compact"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="nodrag text-[10px] text-cyan-400/95 hover:text-cyan-300 hover:underline"
            onClick={(e) => {
              e.stopPropagation();
              setViewerOpen(true);
            }}
          >
            Fullscreen
          </button>
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="nodrag text-[10px] text-zinc-500 hover:text-zinc-300 hover:underline"
            onPointerDown={(e) => e.stopPropagation()}
          >
            New tab
          </a>
        </div>
      </div>
    ) : null;

  const modal = href ? (
    <WorkspaceFileViewerModal
      open={viewerOpen}
      onClose={() => setViewerOpen(false)}
      href={href}
      mimeType={mimeType}
      fileName={fileName}
    />
  ) : null;

  if (!update) {
    return (
      <>
        {shell(
          props.selected,
          "border-slate-400/30",
          "File",
          <>
            <div className="text-sm font-medium text-slate-100">{fileName}</div>
            <div className="mt-1 truncate text-[11px] text-slate-400">{mimeType}</div>
            {previewBlock}
          </>,
        )}
        {modal}
      </>
    );
  }

  return (
    <>
      {shell(props.selected, "border-slate-400/30", "File", (
        <>
          {selected ? (
            <input
              className={fieldClass}
              value={String(d.label ?? d.fileName ?? "")}
              onChange={(e) => update(id, { label: e.target.value })}
              placeholder="Label"
              aria-label="File label"
            />
          ) : (
            <div className="text-sm font-medium text-slate-100">{fileName}</div>
          )}
          <div className="mt-1 truncate text-[11px] text-slate-400">{mimeType}</div>
          {previewBlock}
        </>
      ))}
      {modal}
    </>
  );
}

export function LinkNode(props: NodeProps) {
  const update = useMarkUpdateNode();
  const { id, data, selected } = props;
  const d = data as Record<string, unknown>;
  const url = String(d.url || "").trim();
  const safe = isSafeHttpUrl(url);

  if (!update) {
    return shell(selected, "border-sky-400/35", "Link", (
      <div className="text-sm text-zinc-400">Link</div>
    ));
  }

  if (selected) {
    return shell(selected, "border-sky-400/35", "Link", (
      <div className="flex flex-col gap-2">
        <input
          className={fieldClass}
          value={String(d.label ?? "")}
          onChange={(e) => update(id, { label: e.target.value })}
          placeholder="Title"
        />
        <input
          className={fieldClass}
          value={String(d.url ?? "")}
          onChange={(e) => update(id, { url: e.target.value })}
          placeholder="https://…"
          inputMode="url"
        />
        <textarea
          className={`${fieldClass} min-h-[56px] resize-y`}
          value={String(d.content ?? "")}
          onChange={(e) => update(id, { content: e.target.value })}
          placeholder="Notes (optional)"
        />
      </div>
    ));
  }

  return shell(selected, "border-sky-400/35", "Link", (
    <>
      <div className="text-sm font-medium text-sky-100">{String(d.label || "Link")}</div>
      {safe ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 block truncate text-xs text-cyan-300 underline-offset-2 hover:text-cyan-200 hover:underline"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {url}
        </a>
      ) : (
        <p className="mt-1 text-xs text-zinc-500">
          {url ? "Add a valid http(s) URL" : "— click to set URL —"}
        </p>
      )}
      {d.content ? (
        <p className="mt-1 line-clamp-3 text-[11px] text-zinc-500">{String(d.content)}</p>
      ) : null}
    </>
  ));
}

export function ImageNode(props: NodeProps) {
  const update = useMarkUpdateNode();
  const { id, data, selected } = props;
  const d = data as Record<string, unknown>;
  const url = String(d.url || "").trim();
  const safe = isSafeHttpUrl(url);

  if (!update) {
    return shell(selected, "border-emerald-400/30", "Image", <div className="text-xs text-zinc-500">Image</div>);
  }

  if (selected) {
    return shell(selected, "border-emerald-400/30", "Image", (
      <div className="flex flex-col gap-2">
        <input
          className={fieldClass}
          value={String(d.label ?? "")}
          onChange={(e) => update(id, { label: e.target.value })}
          placeholder="Caption"
        />
        <input
          className={fieldClass}
          value={String(d.url ?? "")}
          onChange={(e) => update(id, { url: e.target.value })}
          placeholder="Image URL (https://…)"
          inputMode="url"
        />
        {isSafeHttpUrl(String(d.url || "").trim()) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={String(d.url || "").trim()}
            alt=""
            className="mt-1 max-h-36 w-full rounded-lg border border-white/10 object-contain opacity-90"
          />
        ) : null}
      </div>
    ));
  }

  return shell(selected, "border-emerald-400/30", "Image", (
    <>
      {safe ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={String(d.label || "Image")}
          className="mt-1 max-h-48 w-full rounded-lg border border-white/10 object-contain"
          onError={(e) => {
            (e.target as HTMLImageElement).style.opacity = "0.25";
          }}
        />
      ) : (
        <p className="py-4 text-center text-xs text-zinc-500">
          {url ? "Invalid image URL" : "— click to add image URL —"}
        </p>
      )}
    </>
  ));
}

export function VideoNode(props: NodeProps) {
  const update = useMarkUpdateNode();
  const { id, data, selected } = props;
  const d = data as Record<string, unknown>;
  const url = String(d.url || "").trim();
  const embed = videoEmbedFromUrl(url);

  if (!update) {
    return shell(selected, "border-fuchsia-400/30", "Video", <div className="text-xs text-zinc-500">Video</div>);
  }

  if (selected) {
    return shell(selected, "border-fuchsia-400/30", "Video", (
      <div className="flex flex-col gap-2">
        <input
          className={fieldClass}
          value={String(d.label ?? "")}
          onChange={(e) => update(id, { label: e.target.value })}
          placeholder="Title"
        />
        <input
          className={fieldClass}
          value={String(d.url ?? "")}
          onChange={(e) => update(id, { url: e.target.value })}
          placeholder="YouTube, Vimeo, or .mp4 URL"
          inputMode="url"
        />
        {embed?.kind === "iframe" ? (
          <div className="mt-1 overflow-hidden rounded-lg border border-white/10">
            <iframe
              title={String(d.label || "Video")}
              src={embed.src}
              className="aspect-video w-full bg-black"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        ) : embed?.kind === "video" && isSafeHttpUrl(embed.src) ? (
          <video
            className="mt-1 max-h-52 w-full rounded-lg border border-white/10"
            src={embed.src}
            controls
            playsInline
          />
        ) : null}
      </div>
    ));
  }

  return shell(selected, "border-fuchsia-400/30", "Video", (
    <>
      {embed?.kind === "iframe" ? (
        <div className="mt-1 overflow-hidden rounded-lg border border-white/10">
          <iframe
            title={String(d.label || "Video")}
            src={embed.src}
            className="aspect-video w-full bg-black"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      ) : embed?.kind === "video" && isSafeHttpUrl(embed.src) ? (
        <video
          className="mt-1 max-h-52 w-full rounded-lg border border-white/10"
          src={embed.src}
          controls
          playsInline
        />
      ) : url ? (
        <p className="py-3 text-center text-xs text-zinc-500">Unsupported or invalid video URL</p>
      ) : (
        <p className="py-4 text-center text-xs text-zinc-500">— click to add video URL —</p>
      )}
    </>
  ));
}

export const markNodeTypes = {
  text: TextNode,
  idea: IdeaNode,
  prompt: PromptNode,
  file: FileNode,
  link: LinkNode,
  image: ImageNode,
  video: VideoNode,
};
