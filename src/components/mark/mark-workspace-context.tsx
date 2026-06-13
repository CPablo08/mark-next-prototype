"use client";

import { createContext, useContext } from "react";

export const MarkWorkspaceIdContext = createContext<string | null>(null);

export type MarkNodeDataPatch = Record<string, unknown>;

export const MarkUpdateNodeContext = createContext<
  ((nodeId: string, patch: MarkNodeDataPatch) => void) | null
>(null);

export function useMarkWorkspaceId() {
  return useContext(MarkWorkspaceIdContext);
}

export function useMarkUpdateNode() {
  return useContext(MarkUpdateNodeContext);
}
