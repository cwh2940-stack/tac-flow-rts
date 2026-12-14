import { makeNode } from "./model.ts";
import type { TacticalNode } from "./model.ts";
import type { Edge } from "@xyflow/react";
export type Equipment = "scout" | "balanced" | "heavy";
export type ForceConfig = {
  count: number;
  equipment: Equipment;
  speed: number;
  energy: number;
  sensorRange: number;
};
export const equipment = {
  scout: {
    label: "정찰형",
    hp: 75,
    drain: 0.8,
    armor: 1.3,
    speed: 42,
    description: "빠른 기본 속도 · 낮은 내구도 · 낮은 소모",
  },
  balanced: {
    label: "균형형",
    hp: 100,
    drain: 1,
    armor: 1,
    speed: 32,
    description: "속도·에너지·내구도의 균형",
  },
  heavy: {
    label: "돌파형",
    hp: 150,
    drain: 1.25,
    armor: 0.65,
    speed: 24,
    description: "느린 기본 속도 · 높은 내구도 · 높은 소모",
  },
};
export const defaultForces: ForceConfig = {
  count: 1,
  equipment: "balanced",
  speed: 32,
  energy: 100,
  sensorRange: 100,
};
export function validForces(value: unknown): ForceConfig {
  const c = value as ForceConfig;
  if (!c || !["scout", "balanced", "heavy"].includes(c.equipment))
    throw new Error("장비 타입을 확인하세요.");
  for (const [key, min, max] of [
    ["count", 1, 5],
    ["speed", 10, 60],
    ["energy", 40, 100],
    ["sensorRange", 20, 220],
  ] as const) {
    if (
      typeof c[key] !== "number" ||
      !Number.isFinite(c[key]) ||
      c[key] < min ||
      c[key] > max
    )
      throw new Error(`유닛 조건 ${key} 범위를 확인하세요.`);
  }
  if (!Number.isInteger(c.count)) throw new Error("유닛 수는 정수여야 합니다.");
  return {
    count: c.count,
    equipment: c.equipment,
    speed: c.speed,
    energy: c.energy,
    sensorRange: c.sensorRange,
  };
}
export function configureUnits(
  nodes: TacticalNode[],
  edges: Edge[],
  config: ForceConfig,
) {
  const old = nodes.filter((n) => n.data.kind === "ally");
  const oldIds = new Set(old.map((n) => n.id));
  const template = old[0] ?? makeNode("ally", "blue-1", { x: 220, y: 90 });
  const units = Array.from({ length: config.count }, (_, i) => {
    const n =
      old[i] ??
      makeNode("ally", `blue-${i + 1}`, {
        x: template.position.x,
        y: template.position.y + i * 155,
      });
    return {
      ...n,
      selected: i === 0,
      data: {
        ...n.data,
        name: `Blue ${String(i + 1).padStart(2, "0")} · ${equipment[config.equipment].label}`,
        speed: config.speed,
        battery: config.energy,
        radius: config.sensorRange,
        hp: equipment[config.equipment].hp,
        equipment: config.equipment,
      },
    };
  });
  const first = units[0].id;
  const baseEdges = edges.map((e) => ({
    ...e,
    source: oldIds.has(e.source) ? first : e.source,
    target: oldIds.has(e.target) ? first : e.target,
  }));
  const unique = baseEdges.filter(
    (e, i, a) =>
      e.source !== e.target &&
      a.findIndex((x) => x.source === e.source && x.target === e.target) === i,
  );
  const incoming = unique.find((e) => e.target === first),
    outgoing = unique.find((e) => e.source === first);
  for (const unit of units.slice(1)) {
    if (incoming)
      unique.push({
        ...incoming,
        id: `${incoming.id}-${unit.id}`,
        target: unit.id,
      });
    if (outgoing)
      unique.push({
        ...outgoing,
        id: `${outgoing.id}-${unit.id}`,
        source: unit.id,
      });
  }
  return {
    nodes: [
      ...nodes
        .filter((n) => n.data.kind !== "ally")
        .map((n) => ({ ...n, selected: false })),
      ...units,
    ],
    edges: unique,
  };
}
