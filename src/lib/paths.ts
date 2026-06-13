import { join } from "path";

export function dataRoot(): string {
  return process.env.MARK_DATA_DIR ?? "data";
}

export function uploadsDir(workspaceId: string): string {
  return join(dataRoot(), "uploads", workspaceId);
}
