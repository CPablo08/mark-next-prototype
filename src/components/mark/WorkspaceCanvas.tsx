"use client";

import { useCallback, useMemo } from "react";
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  addEdge,
  type Connection,
  type Edge,
  type Node,
  type OnEdgesChange,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { markNodeTypes } from "./workflow-nodes";
import { WorkspaceFlowOverlays } from "./workspace-flow-overlays";

type Props = {
  nodes: Node[];
  edges: Edge[];
  onNodesChange: OnNodesChange<Node>;
  onEdgesChange: OnEdgesChange<Edge>;
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
};

export function WorkspaceCanvas({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  setEdges,
}: Props) {
  const onConnect = useCallback(
    (params: Connection) =>
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            id: `e-${params.source}-${params.target}-${Date.now()}`,
          },
          eds,
        ),
      ),
    [setEdges],
  );

  const defaultEdgeOptions = useMemo(
    () => ({
      style: { stroke: "rgba(148, 163, 184, 0.45)", strokeWidth: 1.5 },
    }),
    [],
  );

  return (
    <div className="mark-workspace absolute inset-0 bg-[#050812]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        zoomOnDoubleClick={false}
        nodeTypes={markNodeTypes}
        fitView
        minZoom={0.2}
        maxZoom={1.8}
        proOptions={{ hideAttribution: true }}
        defaultEdgeOptions={defaultEdgeOptions}
        className="!bg-transparent"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.35}
          color="rgba(148, 180, 220, 0.42)"
        />
        <WorkspaceFlowOverlays />
      </ReactFlow>
    </div>
  );
}
