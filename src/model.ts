import type { Node } from "@xyflow/react";
export type Kind =
  | "start"
  | "success"
  | "fail"
  | "ally"
  | "enemy"
  | "target"
  | "weather"
  | "jamming"
  | "ambush"
  | "checkpoint";
export type NodeData = {
  kind: Kind;
  name: string;
  x: number;
  y: number;
  speed: number;
  battery: number;
  radius: number;
  description: string;
  hp: number;
  stage?: number;
  equipment?: "scout" | "balanced" | "heavy";
};
export type TacticalNode = Node<NodeData, "tactical">;
export const catalog: Record<
  Kind,
  { label: string; ko: string; category: string; color: string }
> = {
  start: {
    label: "Spawn",
    ko: "플레이어 시작 지점",
    category: "SCENARIO",
    color: "green",
  },
  success: {
    label: "Victory",
    ko: "게임 승리",
    category: "SCENARIO",
    color: "green",
  },
  fail: {
    label: "Defeat",
    ko: "게임 패배",
    category: "SCENARIO",
    color: "red",
  },
  ally: {
    label: "Blue Unit",
    ko: "플레이어 유닛",
    category: "ENTITY",
    color: "green",
  },
  enemy: {
    label: "Red Sensor Zone",
    ko: "Red 감시 구역",
    category: "ENTITY",
    color: "red",
  },
  target: {
    label: "Goal",
    ko: "게임 목표 지점",
    category: "ENTITY",
    color: "cyan",
  },
  weather: {
    label: "Hazard Zone",
    ko: "게임 방해 구역",
    category: "EVENT",
    color: "amber",
  },
  jamming: {
    label: "Interference Zone",
    ko: "신호 방해 구역",
    category: "EVENT",
    color: "amber",
  },
  checkpoint: {
    label: "Checkpoint",
    ko: "중간 판단 지점",
    category: "EVENT",
    color: "cyan",
  },
  ambush: {
    label: "Energy Drain Zone",
    ko: "에너지 소모 구역",
    category: "EVENT",
    color: "red",
  },
};
export function makeNode(
  kind: Kind,
  id: string,
  position: { x: number; y: number },
): TacticalNode {
  return {
    id,
    type: "tactical",
    position,
    data: {
      kind,
      name: catalog[kind].label,
      x:
        kind === "target"
          ? 800
          : kind === "jamming" || kind === "weather" || kind === "ambush"
            ? 400
            : kind === "enemy"
              ? 650
              : kind === "ally"
                ? 120
                : 0,
      y:
        kind === "target"
          ? 400
          : kind === "jamming" || kind === "weather" || kind === "ambush"
            ? 200
            : kind === "enemy"
              ? 450
              : kind === "ally"
                ? 240
                : 0,
      speed: kind === "ally" ? 32 : 0,
      battery: 100,
      hp: 100,
      radius: kind === "jamming" ? 150 : kind === "target" ? 50 : 100,
      description:
        kind === "ally"
          ? "가상 Blue 팀 유닛입니다. HP와 에너지를 관리하며 Goal까지 이동하세요."
          : "",
    },
  };
}
