import type { Node } from "@xyflow/react";

export function buildWorkspaceSummary(
  nodes: Node[],
  maxContent = 320,
): string {
  if (!nodes.length) {
    return "Workspace is empty. You can add text, idea, prompt, link, image, or video nodes, or upload files.";
  }
  return nodes
    .map((n, i) => {
      const d = n.data as Record<string, unknown>;
      const bits: string[] = [
        `${i + 1}. id=${n.id} type=${n.type} pos=(${Math.round(n.position.x)},${Math.round(n.position.y)})`,
      ];
      if (d.label != null && String(d.label))
        bits.push(`label=${String(d.label)}`);
      if (d.content != null && String(d.content))
        bits.push(`content=${String(d.content).slice(0, maxContent)}`);
      if (d.fileName) bits.push(`fileName=${String(d.fileName)}`);
      if (d.fileId) bits.push(`fileId=${String(d.fileId)}`);
      if (d.mimeType) bits.push(`mime=${String(d.mimeType)}`);
      if (d.url != null && String(d.url)) bits.push(`url=${String(d.url).slice(0, maxContent)}`);
      return bits.join(" | ");
    })
    .join("\n");
}
