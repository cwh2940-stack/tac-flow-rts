import {
  distance,
  detourRoute,
  exposure,
  entryFraction,
} from "../navigation.ts";
import type { Point } from "../navigation.ts";
import type { TacticalNode } from "../model.ts";
import type { Drones, Option } from "../gameTypes.ts";
export const isHazard = (n: TacticalNode) =>
  ["enemy", "jamming", "weather", "ambush"].includes(n.data.kind);
export const isEvent = (n: TacticalNode) =>
  isHazard(n) || n.data.kind === "checkpoint";
export function buildOptions(
  unitId: string,
  zoneId: string,
  nodes: TacticalNode[],
  drones: Drones,
): Option[] {
  const d = drones[unitId],
    unit = nodes.find((n) => n.id === unitId)!,
    current = nodes.find((n) => n.id === zoneId)!;
  const nextStageIndex =
    d.stages[d.stageIndex] === zoneId ? d.stageIndex + 1 : d.stageIndex;
  const destination =
    nodes.find((n) => n.id === d.stages[nextStageIndex]) ??
    nodes.find((n) => n.id === d.targetId)!;
  const dest = { x: destination.data.x, y: destination.data.y };
  const hazards = nodes.filter(isHazard);
  const detour = detourRoute(
    d,
    dest,
    hazards.filter((z) => z.id !== destination.id).map((z) => z.data),
  );
  const retreat = nextStageIndex >= d.stages.length || d.battery < 18;
  const specs = [
    {
      id: "A" as const,
      title: "우회 기동",
      subtitle: "DETOUR",
      route: detour ?? [dest],
      speedFactor: 0.85,
      drain: 0.24,
      available: !!detour,
      wait: 0,
      regen: 0,
      strategy: "detour" as const,
    },
    {
      id: "B" as const,
      title: "고속 돌파",
      subtitle: "RUSH",
      route: [dest],
      speedFactor: 1.65,
      drain: 0.5,
      available: true,
      wait: 0,
      regen: 0,
      strategy: "rush" as const,
    },
    {
      id: "C" as const,
      title: retreat ? "후퇴" : "대기 및 재정비",
      subtitle: retreat ? "RETREAT" : "REGROUP",
      route: retreat ? [d.home] : (detour ?? [dest]),
      speedFactor: retreat ? 1.15 : 0.75,
      drain: retreat ? 0 : 0.18,
      available: true,
      wait: retreat ? 0 : 4,
      regen: retreat ? 0 : 6,
      strategy: retreat ? ("retreat" as const) : ("regroup" as const),
    },
  ];
  const options: Option[] = specs.map((o) => {
    // Estimate up to the next mandatory decision boundary, not through its center.
    let route = o.route;
    if (!retreat || o.id !== "C") {
      if (destination.data.stage) {
        const clipped: Point[] = [];
        let from: Point = d;
        for (const p of route) {
          const t = entryFraction(from, p, {
            ...destination.data,
            radius: destination.data.radius + d.sensorRange * 0.08,
          });
          if (t !== null) {
            clipped.push({
              x: from.x + (p.x - from.x) * t,
              y: from.y + (p.y - from.y) * t,
            });
            break;
          }
          clipped.push(p);
          from = p;
        }
        route = clipped;
      }
    }
    let from: Point = d,
      len = 0,
      inside = 0;
    for (const p of route) {
      len += distance(from, p);
      inside += hazards.reduce((sum, z) => sum + exposure(from, p, z.data), 0);
      from = p;
    }
    const protectedReturn = o.strategy === "retreat";
    const speed =
      (protectedReturn ? Math.max(12, unit.data.speed) : unit.data.speed) *
      o.speedFactor;
    const travelTime = speed > 0 ? len / speed : Infinity;
    const seconds = travelTime + o.wait;
    const exposureSeconds = speed > 0 ? inside / speed : Infinity;
    const cost = protectedReturn
      ? 0
      : (travelTime * o.drain + exposureSeconds * 0.3) * d.gearDrain;
    const startEnergy = Math.min(d.maxEnergy, d.battery + o.regen);
    const energy = Math.max(0, startEnergy - cost);
    const hpLoss = protectedReturn
      ? 0
      : exposureSeconds *
        (o.strategy === "rush" ? 5 : 6) *
        d.armorFactor *
        d.sensorFactor *
        d.supportFactor;
    const success = protectedReturn
      ? 100
      : Number.isFinite(seconds) && o.available
        ? Math.round(
            Math.max(
              0,
              Math.min(
                99,
                100 *
                  Math.min(1, startEnergy / Math.max(cost, 0.01)) *
                  Math.min(
                    1,
                    Math.min(d.maxHp, d.hp + (o.wait ? 8 : 0)) /
                      Math.max(hpLoss, 1),
                  ) -
                  Math.min(38, hpLoss * 1.4) -
                  (energy < 15 ? 12 : 0) +
                  Math.min(3, d.sensorRange / 74),
              ),
            ),
          )
        : 0;
    return {
      ...o,
      seconds,
      energy,
      success,
      nextStageIndex,
      toLabel: protectedReturn ? "Spawn" : destination.data.name,
      distance: len,
      effectiveSpeed: speed,
      exposureSeconds,
      cost,
      hpLoss,
      gearDrain: d.gearDrain,
      armorFactor: d.armorFactor,
      sensorFactor: d.sensorFactor,
      supportFactor: d.supportFactor,
      recommended: false,
      reason:
        o.id === "A"
          ? `${current.data.name}을 피해 다음 판단 지점으로 이동합니다. 예상 ${Math.ceil(seconds)}초, 잔량 ${energy.toFixed(1)}%로 노출을 줄입니다.`
          : o.id === "B"
            ? `다음 지점까지 속도 1.65배. 예상 HP 손실 ${hpLoss.toFixed(1)}, 에너지 ${cost.toFixed(1)}%를 소모합니다.`
            : protectedReturn
              ? "가상 보호 복귀 규칙입니다. 추가 손실 없이 돌아가지만 이번 미션은 실패합니다."
              : `4초간 에너지 최대 6%와 HP 최대 8을 회복한 뒤 저속으로 다음 분기까지 이동합니다.`,
    };
  });
  const viable = options.filter(
    (o) =>
      o.available &&
      o.strategy !== "retreat" &&
      Number.isFinite(o.seconds) &&
      o.energy >= 8 &&
      o.success >= 50,
  );
  const best =
    viable.sort(
      (a, b) =>
        b.success +
        b.energy * 0.18 -
        b.seconds * 0.08 -
        (a.success + a.energy * 0.18 - a.seconds * 0.08),
    )[0] ?? options[2];
  best.recommended = true;
  return options;
}
