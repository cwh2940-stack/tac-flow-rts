import { makeNode } from "./model.ts";
import type { TacticalNode } from "./model.ts";
import type { Edge } from "@xyflow/react";
export function stageNodes(nodes: TacticalNode[]) {
  return nodes
    .filter(
      (n) =>
        ["enemy", "weather", "jamming", "ambush", "checkpoint"].includes(
          n.data.kind,
        ) &&
        Number.isInteger(n.data.stage) &&
        (n.data.stage ?? 0) > 0,
    )
    .sort((a, b) => a.data.stage! - b.data.stage!);
}
export function ensureStages(nodes: TacticalNode[], edges: Edge[]) {
  if (stageNodes(nodes).length >= 3) return { nodes, edges };
  const spawn = nodes.find((n) => n.data.kind === "start"),
    goal = nodes.find((n) => n.data.kind === "target");
  if (!spawn || !goal) return { nodes, edges };
  const clean = nodes.map((n) => ({
    ...n,
    data: { ...n.data, stage: undefined },
  }));
  const checkpoints = [0.22, 0.52, 0.82].map((t, i) => {
    let id = `branch-${i + 1}`;
    while (clean.some((n) => n.id === id)) id += "-new";
    const n = makeNode("checkpoint", id, { x: 440 + i * 235, y: 270 });
    n.data = {
      ...n.data,
      stage: i + 1,
      name: ["1차 접촉 판단", "2차 경로 재평가", "3차 최종 진입"][i],
      x: spawn.data.x + (goal.data.x - spawn.data.x) * t,
      y: spawn.data.y + (goal.data.y - spawn.data.y) * t,
      radius: 24,
      description:
        "우회 경로와 무관하게 진행 유닛이 통과하는 필수 게임 분기입니다.",
    };
    return n;
  });
  const unit = clean.find((n) => n.data.kind === "ally");
  const sequence = [...(unit ? [unit] : [spawn]), ...checkpoints, goal];
  return {
    nodes: [...clean, ...checkpoints],
    edges: [
      ...edges,
      ...sequence
        .slice(0, -1)
        .map((n, i) => ({
          id: `branch-link-${n.id}`,
          source: n.id,
          target: sequence[i + 1].id,
          type: "smoothstep",
          animated: true,
        })),
    ],
  };
}
