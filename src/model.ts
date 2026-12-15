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
    label: "출발점",
    ko: "캐릭터가 출발하는 곳",
    category: "SCENARIO",
    color: "green",
  },
  success: {
    label: "성공 표시",
    ko: "게임 승리",
    category: "SCENARIO",
    color: "green",
  },
  fail: {
    label: "종료 표시",
    ko: "게임 패배",
    category: "SCENARIO",
    color: "red",
  },
  ally: {
    label: "내 캐릭터",
    ko: "내가 움직이는 캐릭터",
    category: "ENTITY",
    color: "green",
  },
  enemy: {
    label: "감시 구역",
    ko: "체력이 줄 수 있는 구역",
    category: "ENTITY",
    color: "red",
  },
  target: {
    label: "도착점",
    ko: "도착하면 성공하는 곳",
    category: "ENTITY",
    color: "cyan",
  },
  weather: {
    label: "방해 구역",
    ko: "게임 방해 구역",
    category: "EVENT",
    color: "amber",
  },
  jamming: {
    label: "신호가 약한 구역",
    ko: "신호 방해 구역",
    category: "EVENT",
    color: "amber",
  },
  checkpoint: {
    label: "선택 지점",
    ko: "중간 판단 지점",
    category: "EVENT",
    color: "cyan",
  },
  ambush: {
    label: "에너지가 줄어드는 구역",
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
          ? "내 캐릭터입니다. 체력과 에너지를 살펴보며 도착점까지 이동하세요."
          : "",
    },
  };
}
