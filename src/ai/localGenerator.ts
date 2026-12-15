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
  source: "local" | "openai";
  notice: string;
  settings: MapRequest;
};
export const themes = {
  coast: "바닷가 길찾기",
  city: "도시 길찾기",
  night: "밤길 찾아가기",
};
export const difficulties = { easy: "쉬움", medium: "보통", hard: "어려움" };
export const defaultMapSettings: MapRequest = {
  theme: "coast",
  difficulty: "medium",
  prompt: "",
};
export function presetMap(
  request: MapRequest,
  notice = "세 번 선택하며 진행하는 게임판을 만들었습니다.",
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
      name: ["첫 번째 선택", "두 번째 선택", "마지막 선택"][i],
      x: target.data.x * t,
      y: target.data.y * t,
      radius: i === 2 ? 24 : 42 + tier * 10,
      description: `${i + 1}번째 선택 지점입니다. 돌아서 가도 다음 선택 지점에 도착합니다.`,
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
      "길을 세 번 골라 도착점까지 가는 게임이에요. 돌아가거나 체력·에너지가 다 떨어지면 먼저 끝나요.",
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
