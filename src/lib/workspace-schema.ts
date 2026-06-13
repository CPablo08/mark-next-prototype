import { z } from "zod";

export const workspaceNodeTypes = z.enum([
  "text",
  "idea",
  "prompt",
  "file",
  "link",
  "image",
  "video",
]);

export const rfPosition = z.object({
  x: z.number(),
  y: z.number(),
});

export const workspaceNodeSchema = z
  .object({
    id: z.string(),
    type: workspaceNodeTypes,
    position: rfPosition,
    data: z
      .object({
        label: z.string().optional(),
        content: z.string().optional(),
        fileId: z.string().optional(),
        fileName: z.string().optional(),
        mimeType: z.string().optional(),
        url: z.string().optional(),
      })
      .default({}),
  })
  .passthrough();

export const workspaceEdgeSchema = z
  .object({
    id: z.string(),
    source: z.string(),
    target: z.string(),
  })
  .passthrough();

export const workspaceGraphSchema = z.object({
  nodes: z.array(workspaceNodeSchema),
  edges: z.array(workspaceEdgeSchema),
});

export type WorkspaceGraph = z.infer<typeof workspaceGraphSchema>;
export type WorkspaceNodeType = z.infer<typeof workspaceNodeTypes>;

export function parseWorkspaceGraph(raw: string): WorkspaceGraph {
  const parsed = JSON.parse(raw) as unknown;
  return workspaceGraphSchema.parse(parsed);
}

export function defaultGraph(): WorkspaceGraph {
  return { nodes: [], edges: [] };
}
