"use client";

import { useEffect, useRef } from "react";

type Props = {
  speaking: boolean;
};

type Vec3 = { x: number; y: number; z: number };

const PHI = (Math.sqrt(5) + 1) / 2 - 1;

/** Evenly distributed points on a unit sphere (Fibonacci lattice). */
function fibonacciSphere(count: number): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const y = 1 - 2 * t;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = 2 * Math.PI * i * PHI;
    pts.push({
      x: Math.cos(theta) * r,
      y,
      z: Math.sin(theta) * r,
    });
  }
  return pts;
}

function rotateY(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c };
}

function rotateX(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x, y: p.y * c - p.z * s, z: p.y * s + p.z * c };
}

function project(
  p: Vec3,
  cx: number,
  cy: number,
  scale: number,
  perspective: number,
): { x: number; y: number; z: number } {
  const denom = perspective - p.z;
  const f = scale / Math.max(0.35, denom);
  return { x: cx + p.x * f, y: cy - p.y * f, z: p.z };
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(/\s+/);
  let line = "";
  let yy = y;
  for (let n = 0; n < words.length; n++) {
    const test = line ? `${line} ${words[n]}` : words[n];
    const m = ctx.measureText(test);
    if (m.width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      line = words[n] ?? "";
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, yy);
}

export function MarkIdlePresence({ speaking }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const speakingRef = useRef(speaking);

  const pointerRef = useRef({
    inside: false,
    cx: 0,
    cy: 0,
  });

  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const basePts = fibonacciSphere(720);
    let raf = 0;
    const t0 = performance.now();
    let yaw = 0;
    let smoothPx = 0;
    let smoothPy = 0;
    let targetPx = 0;
    let targetPy = 0;
    let capturing = false;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const setFromEvent = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      targetPx = e.clientX - rect.left;
      targetPy = e.clientY - rect.top;
      pointerRef.current.inside = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      setFromEvent(e);
    };

    const onPointerDown = (e: PointerEvent) => {
      try {
        canvas.setPointerCapture(e.pointerId);
        capturing = true;
      } catch {
        capturing = false;
      }
      setFromEvent(e);
    };

    const onPointerUp = (e: PointerEvent) => {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        /* not captured */
      }
      capturing = false;
      pointerRef.current.inside = false;
    };

    const onPointerLeave = () => {
      if (!capturing) pointerRef.current.inside = false;
    };

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);

    const ro = new ResizeObserver(() => resize());
    ro.observe(wrap);
    resize();

    const frame = (now: number) => {
      const t = (now - t0) / 1000;
      const speak = speakingRef.current;
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      const cx = w * 0.5;
      const cy = h * 0.46;
      const baseR = Math.min(w, h) * 0.34;

      const aimX = pointerRef.current.inside ? targetPx : cx;
      const aimY = pointerRef.current.inside ? targetPy : cy;
      const follow = speak ? 0.14 : 0.1;
      smoothPx += (aimX - smoothPx) * follow;
      smoothPy += (aimY - smoothPy) * follow;

      const nx = (smoothPx - cx) / Math.max(1, baseR);
      const ny = (smoothPy - cy) / Math.max(1, baseR);
      const cursorYaw = Math.max(-1, Math.min(1, nx)) * 0.85;
      const cursorPitch = Math.max(-1, Math.min(1, ny)) * -0.62;

      const auto = speak ? 0.011 : 0.0065;
      yaw += auto;
      const sway = Math.sin(t * 0.85) * 0.06;
      const swayZ = Math.cos(t * 0.55) * 0.04;
      const yawTotal = yaw + cursorYaw * 0.95 + swayZ;
      const pitchTotal = cursorPitch * 0.9 + sway + Math.sin(t * 1.2 + cursorYaw) * 0.05;

      const breathe =
        1 +
        (speak ? 0.045 : 0.018) * Math.sin(t * (speak ? 7 : 2.4)) +
        (pointerRef.current.inside ? 0.012 : 0);

      ctx.clearRect(0, 0, w, h);

      const projected = basePts.map((p, i) => {
        const tw = 1 + 0.018 * Math.sin(t * 2.8 + i * 0.09);
        let q: Vec3 = { x: p.x * tw, y: p.y * tw, z: p.z * tw };
        q = rotateY(q, yawTotal);
        q = rotateX(q, pitchTotal);
        const s = breathe * (speak ? 1 + 0.02 * Math.sin(t * 13) : 1);
        q = { x: q.x * s, y: q.y * s, z: q.z * s };
        const pr = project(q, cx, cy, baseR, speak ? 2.32 : 2.52);

        const dx = smoothPx - pr.x;
        const dy = smoothPy - pr.y;
        const dist = Math.hypot(dx, dy);
        const sigma = baseR * (speak ? 0.62 : 0.5);
        const front = (pr.z + 1) * 0.5;
        const gauss = Math.exp(-(dist * dist) / (sigma * sigma));
        const pull = gauss * (0.1 + front * 0.14) * (pointerRef.current.inside ? 1 : 0.35);
        const speakBoost = speak ? 1.35 : 1;
        return {
          x: pr.x + dx * pull * 0.28 * speakBoost,
          y: pr.y + dy * pull * 0.28 * speakBoost,
          z: pr.z,
          front,
        };
      });

      projected.sort((a, b) => a.z - b.z);

      for (const p of projected) {
        const r =
          (speak ? 2.1 : 1.55) +
          p.front * (speak ? 1.4 : 1.0) +
          (pointerRef.current.inside ? p.front * gaussNear(smoothPx, smoothPy, p) * 1.2 : 0);

        const alpha = 0.22 + p.front * (speak ? 0.62 : 0.48);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, `rgba(224, 250, 255, ${Math.min(1, alpha + 0.35)})`);
        g.addColorStop(0.35, `rgba(125, 211, 252, ${alpha * 0.9})`);
        g.addColorStop(1, `rgba(34, 211, 238, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.font = "600 11px system-ui, sans-serif";
      ctx.fillStyle = "rgba(148, 163, 184, 0.55)";
      ctx.textAlign = "center";
      ctx.fillText("MARK", cx, cy + baseR * 0.72);

      ctx.font = "400 11px system-ui, sans-serif";
      ctx.fillStyle = "rgba(113, 113, 122, 0.85)";
      wrapText(
        ctx,
        "Move the pointer over the sphere. Select a workspace above to open the canvas.",
        cx,
        Math.min(h - 36, cy + baseR * 0.88),
        w - 48,
        14,
      );

      raf = requestAnimationFrame(frame);
    };

    function gaussNear(mx: number, my: number, p: { x: number; y: number; z: number }) {
      const d = Math.hypot(mx - p.x, my - p.y);
      return Math.exp(-d * d / (120 * 120));
    }

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className="pointer-events-none absolute inset-0 z-[4] flex items-center justify-center"
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="MARK — point cloud; move the pointer to interact"
        className="pointer-events-auto h-[min(72dvh,520px)] w-[min(96vw,560px)] max-w-full touch-none"
        style={{ cursor: "crosshair" }}
      />
    </div>
  );
}
