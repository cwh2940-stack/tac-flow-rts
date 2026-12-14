import type { Edge } from "@xyflow/react";
import { catalog } from "./model.ts";
import type { Kind, TacticalNode } from "./model.ts";
import { validForces } from "./gameSettings.ts";
import type { ForceConfig } from "./gameSettings.ts";
import type { MapRequest } from "./ai/localGenerator.ts";
export type ScenarioFile = {
  format: "tac-flow-rts";
  version: 4;
  scenario: string;
  nodes: TacticalNode[];
  edges: Edge[];
  forces: ForceConfig;
  mapSettings: MapRequest;
};
const finite = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const text = (v: unknown, length: number) =>
  typeof v === "string" && v.length <= length;
export function validateScenario(value: unknown): ScenarioFile {
  const raw = value as ScenarioFile;
  if (
    !raw ||
    raw.format !== "tac-flow-rts" ||
    raw.version !== 4 ||
    !text(raw.scenario, 100) ||
    !Array.isArray(raw.nodes) ||
    raw.nodes.length < 3 ||
    raw.nodes.length > 80 ||
    !Array.isArray(raw.edges) ||
    raw.edges.length > 180
  )
    throw new Error("TAC-FLOW v4 시나리오 JSON을 선택하세요.");
  const forces = validForces(raw.forces);
  const settings = raw.mapSettings;
  if (
    !settings ||
    !["coast", "city", "night"].includes(settings.theme) ||
    !["easy", "medium", "hard"].includes(settings.difficulty) ||
    !text(settings.prompt, 500)
  )
    throw new Error("맵 생성 조건이 올바르지 않습니다.");
  const ids = new Set<string>();
  const stages = new Set<number>();
  const nodes: TacticalNode[] = raw.nodes.map((n) => {
    if (
      !n ||
      !text(n.id, 70) ||
      !n.id ||
      ["__proto__", "constructor", "prototype"].includes(n.id) ||
      ids.has(n.id) ||
      !n.position ||
      !finite(n.position.x, -100000, 100000) ||
      !finite(n.position.y, -100000, 100000) ||
      !n.data
    )
      throw new Error("노드 ID 또는 편집기 위치가 올바르지 않습니다.");
    ids.add(n.id);
    const d = n.data;
    if (
      !Object.hasOwn(catalog, d.kind) ||
      !text(d.name, 100) ||
      !text(d.description, 1000) ||
      !finite(d.x, -100000, 100000) ||
      !finite(d.y, -100000, 100000) ||
      !finite(d.speed, 0, 200) ||
      !finite(d.battery, 0, 100) ||
      !finite(d.hp, 0, 500) ||
      !finite(d.radius, 0, 10000)
    )
      throw new Error("노드 속성 값이 올바르지 않습니다.");
    if (
      d.stage !== undefined &&
      !["enemy", "weather", "jamming", "ambush", "checkpoint"].includes(d.kind)
    )
      throw new Error("분기는 이벤트 노드에만 지정할 수 있습니다.");
    if (
      d.stage !== undefined &&
      (!Number.isInteger(d.stage) ||
        d.stage < 1 ||
        d.stage > 10 ||
        stages.has(d.stage))
    )
      throw new Error("분기 순서는 중복 없이 1~10이어야 합니다.");
    if (d.stage) stages.add(d.stage);
    if (
      d.equipment !== undefined &&
      !["scout", "balanced", "heavy"].includes(d.equipment)
    )
      throw new Error("유닛 장비 타입이 올바르지 않습니다.");
    return {
      id: n.id,
      type: "tactical",
      position: { x: n.position.x, y: n.position.y },
      data: {
        kind: d.kind as Kind,
        name: d.name,
        x: d.x,
        y: d.y,
        speed: d.speed,
        battery: d.battery,
        hp: d.hp,
        radius: d.radius,
        description: d.description,
        ...(d.stage ? { stage: d.stage } : {}),
        ...(d.equipment ? { equipment: d.equipment } : {}),
      },
    };
  });
  const ordered = [...stages].sort((a, b) => a - b);
  if (ordered.some((stage, i) => stage !== i + 1))
    throw new Error("분기 순서는 1부터 연속되어야 합니다.");
  const units = nodes.filter((n) => n.data.kind === "ally").length;
  if (
    nodes.filter((n) => n.data.kind === "start").length !== 1 ||
    !nodes.some((n) => n.data.kind === "target") ||
    units !== forces.count
  )
    throw new Error(
      "Spawn 1개, Goal 및 설정 수와 일치하는 Blue 유닛이 필요합니다.",
    );
  const edgeIds = new Set<string>();
  const edges: Edge[] = raw.edges.map((e) => {
    if (
      !e ||
      !text(e.id, 120) ||
      !e.id ||
      edgeIds.has(e.id) ||
      !ids.has(e.source) ||
      !ids.has(e.target) ||
      e.source === e.target
    )
      throw new Error("유효하지 않은 노드 연결이 있습니다.");
    edgeIds.add(e.id);
    return {
      id: e.id,
      source: e.source,
      target: e.target,
      type: "smoothstep",
      animated: true,
    };
  });
  return {
    format: "tac-flow-rts",
    version: 4,
    scenario: raw.scenario,
    nodes,
    edges,
    forces,
    mapSettings: {
      theme: settings.theme,
      difficulty: settings.difficulty,
      prompt: settings.prompt,
    },
  };
}
export function parseScenario(source: string) {
  if (source.length > 2_000_000)
    throw new Error("JSON은 2MB 이하만 불러올 수 있습니다.");
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    throw new Error("JSON 문법이 올바르지 않습니다.");
  }
  return validateScenario(data);
}
