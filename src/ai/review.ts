import type { ForceConfig } from "../gameSettings.ts";
import type { Choice, Drones, DroneState } from "../gameTypes.ts";
export type FinalUnit = {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  outcome: DroneState["outcome"];
};
export type Timeline = {
  time: number;
  stage: number;
  unitName: string;
  zoneName: string;
  title: string;
  duration: number;
  energyUsed: number;
  hpLost: number;
  predictedEnergy: number;
  predictedSeconds: number;
};
export type RunRecord = {
  id: string;
  date: string;
  scenario: string;
  forces: ForceConfig;
  elapsed: number;
  choices: Choice[];
  units: FinalUnit[];
  score: number;
  grade: "S" | "A" | "B" | "C";
  strengths: string[];
  improvements: string[];
  timeline: Timeline[];
  victory: boolean;
};
export function createReview(input: {
  id: string;
  date: string;
  scenario: string;
  forces: ForceConfig;
  elapsed: number;
  choices: Choice[];
  drones: Drones;
  names: Record<string, string>;
}): RunRecord {
  const { choices, elapsed } = input;
  const units = Object.entries(input.drones).map(([id, d]) => ({
    id,
    name: input.names[id] ?? id,
    hp: d.hp,
    maxHp: d.maxHp,
    energy: d.battery,
    maxEnergy: d.maxEnergy,
    outcome: d.outcome,
  }));
  const count = Math.max(1, units.length),
    wins = units.filter((u) => u.outcome === "goal").length;
  const victory = wins === units.length;
  const energyRatio =
    units.reduce((sum, u) => sum + u.energy / Math.max(1, u.maxEnergy), 0) /
    count;
  const hpRatio =
    units.reduce((sum, u) => sum + u.hp / Math.max(1, u.maxHp), 0) / count;
  const branchRatio =
    Object.values(input.drones).reduce(
      (sum, d) =>
        sum + Math.min(1, d.stageIndex / Math.max(1, d.stages.length)),
      0,
    ) / count;
  const raw = Math.round(
    (55 * wins) / count + 20 * energyRatio + 15 * hpRatio + 10 * branchRatio,
  );
  const score = Math.min(victory ? 100 : 69, Math.max(0, raw));
  const timeline: Timeline[] = choices.map((c, i) => {
    const next = choices.slice(i + 1).find((n) => n.unitId === c.unitId);
    const final = units.find((u) => u.id === c.unitId)!;
    return {
      time: c.time,
      stage: c.stage,
      unitName: c.unitName,
      zoneName: c.zoneName,
      title: c.title,
      duration: Math.max(0, (next?.time ?? elapsed) - c.time),
      energyUsed: c.energyBefore - (next?.energyBefore ?? final.energy),
      hpLost: c.hpBefore - (next?.hpBefore ?? final.hp),
      predictedEnergy: c.expectedEnergy,
      predictedSeconds: c.expectedSeconds,
    };
  });
  const detours = choices.filter((c) => c.strategy === "detour").length,
    rushes = choices.filter((c) => c.strategy === "rush").length,
    regroups = choices.filter((c) => c.strategy === "regroup").length;
  const strengths: string[] = [
    `${count}개 캐릭터 중 ${wins}개가 도착점에 도달했습니다. ${choices.length}회 판단 중 ${choices.filter((c) => c.recommended).length}회 추천을 선택했습니다.`,
  ];
  if (detours)
    strengths.push(
      `돌아서 가기를 ${detours}회 사용했습니다. 종료 시 평균 체력 남은 비율 ${(hpRatio * 100).toFixed(0)}%를 기록했습니다.`,
    );
  if (regroups)
    strengths.push(
      `쉬어 가기를 ${regroups}회 선택해 회복 규칙을 활용했습니다. 실제 구간별 회복·소모는 선택 기록에 반영했습니다.`,
    );
  if (energyRatio >= 0.3)
    strengths.push(
      `처음 에너지 대비 평균 ${(energyRatio * 100).toFixed(0)}%를 남겼습니다.`,
    );
  const improvements: string[] = [];
  const failures = units.filter(
    (u) => u.outcome === "depleted" || u.outcome === "defeated",
  );
  if (failures.length)
    improvements.push(
      `${failures.map((u) => u.name).join(", ")}이 ${failures.some((u) => u.outcome === "depleted") ? "에너지 또는 체력" : "체력"} 소진으로 종료되었습니다. 다음 판에는 구간 예상 잔량과 장비 내구도를 함께 비교하세요.`,
    );
  const costly = [...timeline].sort((a, b) => b.energyUsed - a.energyUsed)[0];
  if (costly)
    improvements.push(
      `${costly.unitName}의 ${costly.stage}단계 '${costly.title}' 이후 구간에서 ${Math.max(0, costly.energyUsed).toFixed(1)}%와 ${costly.duration.toFixed(1)}초를 사용했습니다. 같은 조건의 다른 선택과 기록 보기에서 비교하세요.`,
    );
  if (rushes && hpRatio < 0.8)
    improvements.push(
      `빠르게 지나가기 ${rushes}회 이후 평균 체력 남은 비율이 ${(hpRatio * 100).toFixed(0)}%입니다. 빠른 도달과 체력 손실의 교환 관계를 확인하세요.`,
    );
  if (units.some((u) => u.outcome === "retreated"))
    improvements.push(
      "보호 복귀는 캐릭터을 보존하지만 도착점 점수를 얻지 못합니다. 복귀 전 단계에서 재정비와 처음 에너지 설정을 비교해 보세요.",
    );
  if (!improvements.length)
    improvements.push(
      `완료 시간 ${elapsed.toFixed(1)}초를 기준 기록으로 저장했습니다. 동일한 맵·캐릭터 조건에서 한 가지 선택만 바꿔 시간과 잔량을 비교하세요.`,
    );
  return {
    id: input.id,
    date: input.date,
    scenario: input.scenario,
    forces: { ...input.forces },
    elapsed,
    choices: choices.map((c) => ({ ...c })),
    units,
    score,
    grade: score >= 90 ? "S" : score >= 75 ? "A" : score >= 55 ? "B" : "C",
    strengths,
    improvements,
    timeline,
    victory,
  };
}
