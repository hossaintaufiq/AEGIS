"use client";

import "@xyflow/react/dist/style.css";
import { Background, Controls, ReactFlow, type Edge, type Node } from "@xyflow/react";

/** Thin wrapper so graph screens share theming. Nodes are tabbable lists elsewhere; this view is a visual aid. */
export function Graph({ nodes, edges, label, height = 460, onNodeClick }: { nodes: Node[]; edges: Edge[]; label: string; height?: number; onNodeClick?: (id: string) => void }) {
  return (
    <div role="group" aria-label={label} style={{ height }} className="overflow-hidden rounded-xl border border-line bg-bg">
      <ReactFlow nodes={nodes} edges={edges} fitView fitViewOptions={{ padding: 0.2 }} nodesDraggable={false} nodesConnectable={false} proOptions={{ hideAttribution: true }} minZoom={0.3}
        onNodeClick={(_, n) => onNodeClick?.(n.id)}>
        <Background color="var(--line)" gap={20} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}

export const nodeStyle = (color: string): React.CSSProperties => ({ background: "var(--surface)", color: "var(--fg)", border: `2px solid ${color}`, borderRadius: 10, fontSize: 12, padding: "6px 10px", width: 168 });
