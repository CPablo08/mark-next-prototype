import { nanoid } from "nanoid";
import type { Edge, Node } from "@xyflow/react";
import { z } from "zod";

const markActionSchema = z.union([
  z.object({
    op: z.literal("createNode"),
    id: z.string().optional(),
    nodeType: z.enum([
      "text",
      "idea",
      "prompt",
      "file",
      "link",
      "image",
      "video",
    ]),
    x: z.number(),
    y: z.number(),
    content: z.string().optional(),
    label: z.string().optional(),
    url: z.string().optional(),
  }),
  z.object({
    op: z.literal("updateNode"),
    id: z.string(),
    content: z.string().optional(),
    label: z.string().optional(),
    url: z.string().optional(),
    x: z.number().optional(),
    y: z.number().optional(),
  }),
  z.object({
    op: z.literal("removeNode"),
    id: z.string(),
  }),
  z.object({
    op: z.literal("connect"),
    edgeId: z.string().optional(),
    source: z.string(),
    target: z.string(),
  }),
  z
    .object({
      op: z.literal("removeEdge"),
      edgeId: z.string().optional(),
      id: z.string().optional(),
    })
    .refine((a) => Boolean(a.edgeId || a.id), {
      message: "removeEdge requires edgeId or id",
    }),
]);

export type MarkAction = z.infer<typeof markActionSchema>;

export const markActionsArraySchema = z.array(markActionSchema);

export function applyMarkActions(
  nodes: Node[],
  edges: Edge[],
  actions: unknown,
): { nodes: Node[]; edges: Edge[] } {
  const parsed = markActionsArraySchema.safeParse(actions);
  if (!parsed.success) {
    return { nodes, edges };
  }
  let nextNodes = [...nodes];
  let nextEdges = [...edges];
  for (const action of parsed.data) {
    switch (action.op) {
      case "createNode": {
        const id = action.id ?? nanoid();
        if (nextNodes.some((n) => n.id === id)) break;
        nextNodes.push({
          id,
          type: action.nodeType,
          position: { x: action.x, y: action.y },
          data: {
            label: action.label ?? "",
            content: action.content ?? "",
            ...(action.url !== undefined ? { url: action.url } : {}),
          },
        });
        break;
      }
      case "updateNode": {
        nextNodes = nextNodes.map((n) => {
          if (n.id !== action.id) return n;
          const data = { ...(n.data as Record<string, unknown>) };
          if (action.content !== undefined) data.content = action.content;
          if (action.label !== undefined) data.label = action.label;
          if (action.url !== undefined) data.url = action.url;
          const pos =
            action.x !== undefined || action.y !== undefined
              ? {
                  x: action.x ?? n.position.x,
                  y: action.y ?? n.position.y,
                }
              : n.position;
          return { ...n, position: pos, data };
        });
        break;
      }
      case "removeNode": {
        nextNodes = nextNodes.filter((n) => n.id !== action.id);
        nextEdges = nextEdges.filter(
          (e) => e.source !== action.id && e.target !== action.id,
        );
        break;
      }
      case "connect": {
        const eid =
          action.edgeId ?? `e-${action.source}-${action.target}-${nanoid(6)}`;
        if (nextEdges.some((e) => e.id === eid)) break;
        nextEdges.push({
          id: eid,
          source: action.source,
          target: action.target,
        });
        break;
      }
      case "removeEdge": {
        const eid = action.edgeId ?? action.id;
        if (eid) {
          nextEdges = nextEdges.filter((e) => e.id !== eid);
        }
        break;
      }
      default:
        break;
    }
  }
  return { nodes: nextNodes, edges: nextEdges };
}
