"use client";

import ReactMarkdown from "react-markdown";

export function ChatMarkdown({ text }: { text: string }) {
  return (
    <ReactMarkdown
      components={{
        a: ({ href, children }) => (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="text-cyan-300 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200"
          >
            {children}
          </a>
        ),
        code: ({ className, children, ...props }) => (
          <code
            className={`rounded border border-white/10 bg-black/50 px-1 py-0.5 font-mono text-[11px] text-emerald-200/90 ${className ?? ""}`}
            {...props}
          >
            {children}
          </code>
        ),
        pre: ({ children }) => (
          <pre className="my-2 overflow-x-auto rounded-lg border border-white/10 bg-black/55 p-3 text-xs">
            {children}
          </pre>
        ),
        ul: ({ children }) => (
          <ul className="my-1 list-disc space-y-0.5 pl-4 text-zinc-300">{children}</ul>
        ),
        ol: ({ children }) => (
          <ol className="my-1 list-decimal space-y-0.5 pl-4 text-zinc-300">{children}</ol>
        ),
        h1: ({ children }) => (
          <h4 className="mb-1 mt-2 text-sm font-medium text-zinc-100">{children}</h4>
        ),
        h2: ({ children }) => (
          <h4 className="mb-1 mt-2 text-sm font-medium text-zinc-100">{children}</h4>
        ),
        h3: ({ children }) => (
          <h4 className="mb-1 mt-2 text-sm font-medium text-zinc-100">{children}</h4>
        ),
        p: ({ children }) => <p className="mb-1.5 last:mb-0 text-zinc-200/95">{children}</p>,
      }}
    >
      {text}
    </ReactMarkdown>
  );
}
