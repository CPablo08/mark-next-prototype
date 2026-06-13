"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export type FileMediaKind = "image" | "video" | "audio" | "pdf" | "text" | "other";

export function fileMediaKind(mime: string): FileMediaKind {
  const m = mime.toLowerCase();
  if (m.startsWith("image/")) return "image";
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("audio/")) return "audio";
  if (m === "application/pdf" || m.includes("pdf")) return "pdf";
  if (
    m.startsWith("text/") ||
    m === "application/json" ||
    m.includes("xml") ||
    m.includes("javascript") ||
    m.includes("typescript")
  ) {
    return "text";
  }
  return "other";
}

function TextFilePreview({ href, full }: { href: string; full: boolean }) {
  const [textBody, setTextBody] = useState<string | null>(null);
  const [textErr, setTextErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch(href, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.text();
      })
      .then((t) => {
        if (!cancelled) {
          setTextErr(null);
          setTextBody(t);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTextBody(null);
          setTextErr("Could not load preview");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [href]);

  if (textErr) {
    return <p className="text-center text-xs text-zinc-500">{textErr}</p>;
  }
  if (textBody === null) {
    return (
      <p className="py-4 text-center text-[11px] text-zinc-500">Loading text…</p>
    );
  }
  return (
    <pre
      className={`nodrag overflow-auto rounded-lg border border-white/10 bg-black/60 p-2 font-mono text-[11px] leading-relaxed text-zinc-300 ${
        full ? "max-h-[min(88dvh,900px)] max-w-4xl whitespace-pre-wrap" : "max-h-36 max-w-full whitespace-pre-wrap"
      }`}
    >
      {full ? textBody : textBody.length > 1200 ? `${textBody.slice(0, 1200)}…` : textBody}
    </pre>
  );
}

type MediaBodyProps = {
  href: string;
  mimeType: string;
  fileName: string;
  variant: "compact" | "fullscreen";
};

export function WorkspaceFileMediaBody({
  href,
  mimeType,
  fileName,
  variant,
}: MediaBodyProps) {
  const kind = fileMediaKind(mimeType);
  const full = variant === "fullscreen";

  if (kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={href}
        alt={fileName}
        className={`nodrag rounded-lg border border-white/10 bg-black/40 object-contain ${
          full ? "max-h-[min(92dvh,1200px)] max-w-full" : "max-h-40 w-full"
        }`}
        draggable={false}
      />
    );
  }

  if (kind === "video") {
    return (
      <video
        src={href}
        controls
        playsInline
        preload="metadata"
        className={`nodrag w-full rounded-lg border border-white/10 bg-black ${
          full ? "max-h-[min(92dvh,1200px)]" : "max-h-44"
        }`}
      />
    );
  }

  if (kind === "audio") {
    return (
      <audio
        src={href}
        controls
        preload="metadata"
        className="nodrag w-full"
      />
    );
  }

  if (kind === "pdf") {
    return (
      <iframe
        title={fileName}
        src={href}
        className={`nodrag rounded-lg border border-white/15 bg-zinc-900 ${
          full ? "h-[min(92dvh,1200px)] w-full max-w-5xl" : "h-40 w-full"
        }`}
      />
    );
  }

  if (kind === "text") {
    return <TextFilePreview href={href} full={full} />;
  }

  return (
    <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-4 text-center">
      <p className="text-[11px] text-zinc-500">No inline preview for this type.</p>
      <p className="mt-1 truncate font-mono text-[10px] text-zinc-600">{mimeType || "unknown"}</p>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="nodrag mt-2 inline-block text-xs text-cyan-400 hover:underline"
        onPointerDown={(e) => e.stopPropagation()}
      >
        Open in new tab
      </a>
    </div>
  );
}

type ModalProps = {
  open: boolean;
  onClose: () => void;
  href: string | undefined;
  mimeType: string;
  fileName: string;
};

export function WorkspaceFileViewerModal({
  open,
  onClose,
  href,
  mimeType,
  fileName,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (typeof document === "undefined" || !open || !href) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/88 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Full screen: ${fileName}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[96dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#070d18] shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <span className="min-w-0 truncate text-sm font-medium text-zinc-100">{fileName}</span>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/10"
          >
            Close
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-auto p-4">
          <div className="flex min-h-[40dvh] items-center justify-center">
            <WorkspaceFileMediaBody
              href={href}
              mimeType={mimeType}
              fileName={fileName}
              variant="fullscreen"
            />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
