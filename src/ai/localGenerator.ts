import { makeNode } from "../model.ts";
import type { TacticalNode } from "../model.ts";
import type { Edge } from "@xyflow/react";
export type MapRequest = {
  theme: "coast" | "city" | "night";
  difficulty: "easy" | "medium" | "hard";
  prompt: string;
};
export type GameMap = {
  name: string;
  description: string;
  nodes: TacticalNode[];
  edges: Edge[];
  source: "local";
  notice: string;
  settings: MapRequest;
};
export const themes = {
  coast: "해안 거점 돌파",
  city: "도심 방어선 돌파",
  night: "야간 침투",
};
export const difficulties = { easy: "초급", medium: "중급", hard: "고급" };
export const defaultMapSettings: MapRequest = {
  theme: "coast",
  difficulty: "medium",
  prompt: "",
};
export function presetMap(
  request: MapRequest,
  notice = "로컬 규칙으로 3단계 분기 맵을 생성했습니다.",
): GameMap {
  const tier = { easy: 0, medium: 1, hard: 2 }[request.difficulty];
  const goal = { coast: [900, 240], city: [700, 550], night: [1000, 70] }[
    request.theme
  ];
  const scale = /넓은|장거리|큰 맵/.test(request.prompt)
    ? 1.15
    : /짧은|작은 맵/.test(request.prompt)
      ? 0.85
      : 1;
  const spawn = makeNode("start", "start-01", { x: 0, y: 70 });
  spawn.data = { ...spawn.data, x: 0, y: 0 };
  const unit = makeNode("ally", "ally-01", { x: 225, y: 70 });
  unit.data = { ...unit.data, x: 0, y: 0 };
  unit.selected = true;
  const target = makeNode("target", "target-01", { x: 1180, y: 70 });
  target.data = {
    ...target.data,
    x: goal[0] * scale,
    y: goal[1] * scale,
    radius: 35,
  };
  const stages = [0.18, 0.5, 0.8].map((t, i) => {
    const n = makeNode(
      i === 0 ? "enemy" : i === 1 ? "weather" : "checkpoint",
      `stage-${i + 1}`,
      { x: 465 + i * 235, y: 70 },
    );
    n.data = {
      ...n.data,
      stage: i + 1,
      name: ["1차 정찰·접촉", "2차 방해 구역", "3차 최종 거점 진입"][i],
      x: target.data.x * t,
      y: target.data.y * t,
      radius: i === 2 ? 24 : 42 + tier * 10,
      description: `필수 ${i + 1}/3 분기. 우회 후에도 다음 판단 지점을 거칩니다.`,
    };
    return n;
  });
  const nodes = [spawn, unit, ...stages, target];
  const edges = nodes
    .slice(0, -1)
    .map((n, i) => ({
      id: `local-link-${i}`,
      source: n.id,
      target: nodes[i + 1].id,
      type: "smoothstep",
      animated: true,
    }));
  return {
    name: `${themes[request.theme]} · ${difficulties[request.difficulty]}`,
    description:
      "1차 접촉 → 2차 방해 구역 → 3차 최종 진입. 계속 진행하는 유닛은 3회의 판단을 거칩니다. 후퇴·방전·HP 소진 시 먼저 종료될 수 있습니다.",
    nodes,
    edges,
    source: "local",
    notice,
    settings: { ...request, prompt: request.prompt.slice(0, 500) },
  };
}
export function generateMap(request: MapRequest): GameMap {
  return presetMap(request);
}
