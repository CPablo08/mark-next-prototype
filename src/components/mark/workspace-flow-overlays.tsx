"use client";

import { Panel, useReactFlow, useViewport } from "@xyflow/react";

export function WorkspaceFlowOverlays() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const { zoom } = useViewport();
  const zoomPct = Math.round(zoom * 100);

  return (
    <>
      <Panel position="center-left" className="ml-2">
        <div
          className="flex flex-col gap-0.5 rounded-2xl border border-white/12 bg-[#060d1a]/95 p-1 shadow-[0_8px_32px_rgba(0,0,0,0.5)] backdrop-blur-md"
          role="toolbar"
          aria-label="Canvas zoom"
        >
          <div className="px-1 py-0.5 text-center font-mono text-[9px] tabular-nums text-zinc-500">
            {zoomPct}%
          </div>
          <button
            type="button"
            onClick={() => zoomIn({ duration: 200 })}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-200 transition-colors hover:bg-cyan-500/15 hover:text-cyan-100"
            title="Zoom in"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
          <div className="mx-1 border-t border-white/10" />
          <button
            type="button"
            onClick={() => zoomOut({ duration: 200 })}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-200 transition-colors hover:bg-cyan-500/15 hover:text-cyan-100"
            title="Zoom out"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          <div className="mx-1 border-t border-white/10" />
          <button
            type="button"
            onClick={() => fitView({ padding: 0.15, duration: 260 })}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-200 transition-colors hover:bg-cyan-500/15 hover:text-cyan-100"
            title="Fit view"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </Panel>
    </>
  );
}
