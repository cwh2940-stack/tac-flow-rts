import type { Edge } from "@xyflow/react";
import type { TacticalNode } from "./model.ts";
import { distance, entryFraction } from "./navigation.ts";
import type { Point } from "./navigation.ts";
import { equipment } from "./gameSettings.ts";
import { stageNodes } from "./stages.ts";
import { buildOptions, isHazard, isEvent } from "./ai/localAdvisor.ts";
import type { Drones, DroneState, Decision, Option } from "./gameTypes.ts";
export type {
  Drones,
  DroneState,
  Decision,
  Choice,
  Option,
  Strategy,
} from "./gameTypes.ts";
export type { Point } from "./navigation.ts";
export { buildOptions, isHazard };
export const BATTERY_DRAIN = 0.2;
export function timestamp(seconds: number) {
  const n = Math.floor(seconds);
  return `${String(Math.floor(n / 3600)).padStart(2, "0")}:${String(Math.floor(n / 60) % 60).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
}
export const logAt = (time: number, message: string) =>
  `[${timestamp(time)}] ${message}`;
export function applyOptionToUnit(
  drones: Drones,
  unitId: string,
  zoneId: string,
  option: Option,
): Drones {
  const d = drones[unitId];
  return {
    ...drones,
    [unitId]: {
      ...d,
      route: option.route.map((p) => ({ ...p })),
      strategy: option.strategy,
      speedFactor: option.speedFactor,
      drain: option.drain,
      waitRemaining: option.wait,
      stageIndex: option.nextStageIndex,
      handled: [...d.handled, zoneId],
    },
  };
}
export function reachableTarget(
  unit: TacticalNode,
  nodes: TacticalNode[],
  edges: Edge[],
) {
  const queue = [unit.id],
    seen = new Set<string>();
  while (queue.length) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const n = nodes.find((n) => n.id === id);
    if (n?.data.kind === "target") return n;
    queue.push(...edges.filter((e) => e.source === id).map((e) => e.target));
  }
  return nodes.find((n) => n.data.kind === "target");
}

export function launch(nodes: TacticalNode[], edges: Edge[]) {
  const start = nodes.find((n) => n.data.kind === "start"),
    allies = nodes.filter((n) => n.data.kind === "ally");
  const drones: Drones = {};
  if (!start || !allies.length || !nodes.some((n) => n.data.kind === "target"))
    return {
      drones,
      logs: [],
      error: "Spawn, Blue Unit, Goal 노드를 각각 하나 이상 추가하세요.",
    };
  const stages = stageNodes(nodes).map((n) => n.id);
  for (const n of allies) {
    const target = reachableTarget(n, nodes, edges)!;
    const home = { x: start.data.x, y: start.data.y };
    const gear = equipment[n.data.equipment ?? "balanced"];
    const next = nodes.find((n) => n.id === stages[0]) ?? target;
    drones[n.id] = {
      ...home,
      home,
      battery: n.data.battery,
      maxEnergy: n.data.battery,
      hp: n.data.hp ?? gear.hp,
      maxHp: n.data.hp ?? gear.hp,
      heading: 0,
      targetId: target.id,
      trail: [home],
      arrived: false,
      failed: false,
      zones: [],
      lowBatteryWarned: false,
      route: [{ x: next.data.x, y: next.data.y }],
      strategy: "normal",
      handled: [],
      outcome: "playing",
      speedFactor: 1,
      drain: BATTERY_DRAIN,
      stages,
      stageIndex: 0,
      waitRemaining: 0,
      gearDrain: gear.drain,
      armorFactor: gear.armor,
      sensorFactor: 1 - Math.min(0.2, n.data.radius / 1100),
      supportFactor: 1 / (1 + 0.04 * (allies.length - 1)),
      sensorRange: n.data.radius,
    };
  }
  return {
    drones,
    logs: [
      logAt(
        0,
        `로컬 엔진 시작 · ${allies.length}개 유닛 · ${stages.length}단계 필수 분기`,
      ),
    ],
  };
}
function routeFor(d: DroneState, nodes: TacticalNode[]) {
  if (d.strategy !== "normal") return d.route;
  const target =
    nodes.find((n) => n.id === d.stages[d.stageIndex]) ??
    nodes.find((n) => n.id === d.targetId);
  return target ? [{ x: target.data.x, y: target.data.y }] : d.route;
}
export function advance(
  nodes: TacticalNode[],
  drones: Drones,
  dt: number,
  elapsed: number,
) {
  const events = nodes.filter(isEvent),
    hazards = nodes.filter(isHazard);
  let step = dt,
    hit: { unitId: string; zoneId: string } | null = null;
  for (const [id, d] of Object.entries(drones)) {
    if (
      d.outcome !== "playing" ||
      d.strategy === "retreat" ||
      d.waitRemaining >= dt
    )
      continue;
    const unit = nodes.find((n) => n.id === id);
    if (!unit) continue;
    let remaining = dt - d.waitRemaining,
      from: Point = d,
      offset = d.waitRemaining;
    const speed = Math.max(0, unit.data.speed * d.speedFactor);
    for (const dest of routeFor(d, nodes)) {
      const len = distance(from, dest),
        segmentTime = speed > 0 ? Math.min(remaining, len / speed) : remaining;
      const travel = speed * segmentTime;
      const end =
        len > 0
          ? {
              x: from.x + ((dest.x - from.x) / len) * travel,
              y: from.y + ((dest.y - from.y) / len) * travel,
            }
          : from;
      for (const z of events) {
        if (
          d.handled.includes(z.id) ||
          (z.data.stage && z.id !== d.stages[d.stageIndex])
        )
          continue;
        const t = entryFraction(from, end, {
          ...z.data,
          radius: z.data.radius + d.sensorRange * 0.08,
        });
        if (t !== null) {
          const at = offset + segmentTime * t;
          if (at < step || (!hit && at <= step)) {
            step = at;
            hit = { unitId: id, zoneId: z.id };
          }
        }
      }
      remaining -= segmentTime;
      offset += segmentTime;
      from = end;
      if (remaining < 1e-9) break;
    }
  }
  const next: Drones = {},
    logs: string[] = [];
  let duration = 0;
  for (const [id, d] of Object.entries(drones)) {
    if (d.outcome !== "playing") {
      next[id] = d;
      continue;
    }
    const unit = nodes.find((n) => n.id === id);
    if (!unit) {
      next[id] = { ...d, outcome: "defeated", failed: true };
      continue;
    }
    let current: Point = { x: d.x, y: d.y },
      route = [...routeFor(d, nodes)],
      energy = d.battery,
      hp = d.hp,
      remaining = step,
      used = 0,
      heading = d.heading,
      wait = d.waitRemaining;
    if (wait > 0) {
      const time = Math.min(wait, remaining);
      energy = Math.min(d.maxEnergy, energy + time * 1.5);
      hp = Math.min(d.maxHp, hp + time * 2);
      wait -= time;
      remaining -= time;
      used += time;
    }
    while (remaining > 1e-9 && route.length) {
      const dest = route[0],
        len = distance(current, dest);
      if (len < 1e-7) {
        current = dest;
        route.shift();
        continue;
      }
      const speed =
        (d.strategy === "retreat"
          ? Math.max(12, unit.data.speed)
          : Math.max(0, unit.data.speed)) * d.speedFactor;
      const inside = hazards.filter(
        (z) => distance(current, z.data) <= z.data.radius + 1e-5,
      ).length;
      const drain =
        d.strategy === "retreat" ? 0 : (d.drain + inside * 0.3) * d.gearDrain;
      const damage =
        d.strategy === "retreat"
          ? 0
          : inside *
            (d.strategy === "rush" ? 5 : 6) *
            d.armorFactor *
            d.sensorFactor *
            d.supportFactor;
      const time = Math.min(
        remaining,
        speed > 0 ? len / speed : remaining,
        drain > 0 ? energy / drain : Infinity,
        damage > 0 ? hp / damage : Infinity,
      );
      if (time <= 1e-9) break;
      const travel = Math.min(len, speed * time);
      current = {
        x: current.x + ((dest.x - current.x) / len) * travel,
        y: current.y + ((dest.y - current.y) / len) * travel,
      };
      heading =
        (Math.atan2(dest.y - current.y, dest.x - current.x) * 180) / Math.PI;
      energy = Math.max(0, energy - drain * time);
      hp = Math.max(0, hp - damage * time);
      remaining -= time;
      used += time;
      if (len - travel < 1e-6) route.shift();
      if ((energy <= 1e-8 || hp <= 1e-8) && d.strategy !== "retreat") break;
    }
    let outcome: DroneState["outcome"] = "playing";
    if (energy <= 1e-8 && d.strategy !== "retreat") outcome = "depleted";
    else if (hp <= 1e-8 && d.strategy !== "retreat") outcome = "defeated";
    else if (!route.length && wait <= 0) {
      if (d.strategy === "retreat") outcome = "retreated";
      else if (d.stageIndex >= d.stages.length) outcome = "goal";
    }
    if (outcome !== "playing")
      logs.push(
        logAt(
          elapsed - dt + used,
          `${unit.data.name} · ${outcome === "goal" ? "Goal 도달" : outcome === "retreated" ? "Spawn 복귀" : outcome === "depleted" ? "에너지 소진" : "HP 소진"}`,
        ),
      );
    if (energy <= 20 && !d.lowBatteryWarned)
      logs.push(
        logAt(elapsed - dt + used, `${unit.data.name} · 에너지 20% 이하`),
      );
    const last = d.trail[d.trail.length - 1];
    next[id] = {
      ...d,
      ...current,
      route,
      battery: energy,
      hp,
      heading,
      waitRemaining: wait,
      trail:
        distance(last, current) >= 2 || outcome !== "playing"
          ? [...d.trail, current].slice(-2000)
          : d.trail,
      outcome,
      arrived: outcome === "goal" || outcome === "retreated",
      failed: outcome === "depleted" || outcome === "defeated",
      lowBatteryWarned: d.lowBatteryWarned || energy <= 20,
      zones: hazards
        .filter((z) => distance(current, z.data) <= z.data.radius)
        .map((z) => z.id),
    };
    duration = Math.max(duration, used);
  }
  let decision: Decision | null = null;
  if (hit && next[hit.unitId]?.outcome === "playing") {
    const d = next[hit.unitId];
    const zone = nodes.find((n) => n.id === hit!.zoneId)!;
    decision = {
      ...hit,
      options: buildOptions(hit.unitId, hit.zoneId, nodes, next),
      stage: zone.data.stage ?? d.stageIndex + 1,
      totalStages: d.stages.length,
    };
    logs.push(
      logAt(
        elapsed - dt + step,
        `${nodes.find((n) => n.id === hit!.unitId)?.data.name} · ${decision.stage}/${decision.totalStages} ${zone.data.name} · 선택 대기`,
      ),
    );
  }
  const complete = Object.values(next).every((d) => d.outcome !== "playing");
  return {
    drones: next,
    logs,
    decision,
    complete,
    duration: decision ? step : complete ? duration : step,
  };
}
