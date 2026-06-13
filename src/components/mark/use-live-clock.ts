"use client";

import { useEffect, useState } from "react";

export function useLiveClock(updateMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), updateMs);
    return () => window.clearInterval(id);
  }, [updateMs]);
  return {
    now,
    time: now.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
    }),
    date: now.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
  };
}
