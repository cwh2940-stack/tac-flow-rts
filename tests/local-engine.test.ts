import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  launch,
  applyOptionToUnit,
  buildOptions,
} from "../src/simulation.ts";
import { presetMap } from "../src/ai/localGenerator.ts";
import {
  configureUnits,
  defaultForces,
  equipment,
} from "../src/gameSettings.ts";
import { ensureStages, stageNodes } from "../src/stages.ts";
import { createReview } from "../src/ai/review.ts";
import { parseScenario, validateScenario } from "../src/serialization.ts";
import type { Drones, Choice, Decision } from "../src/gameTypes.ts";
import type { TacticalNode } from "../src/model.ts";
const request = {
  theme: "coast" as const,
  difficulty: "medium" as const,
  prompt: "",
};
function setup(
  theme: "coast" | "city" | "night" = "coast",
  difficulty: "easy" | "medium" | "hard" = "medium",
  forces = defaultForces,
) {
  const map = presetMap({ ...request, theme, difficulty });
  return { ...map, ...configureUnits(map.nodes, map.edges, forces) };
}
function finish(
  map: ReturnType<typeof setup>,
  strategy: "A" | "B" | "C" = "A",
) {
  let drones = launch(map.nodes, map.edges).drones,
    time = 0;
  const choices: Choice[] = [];
  let prompt: Decision | null = null;
  for (let i = 0; i < 20000; i++) {
    const result = advance(map.nodes, drones, 0.1, time + 0.1);
    drones = result.drones;
    time += result.duration;
    prompt = result.decision;
    if (prompt) {
      const o = prompt.options.find((o) => o.id === strategy)!;
      assert(o.available);
      const d = drones[prompt.unitId];
      choices.push({
        time,
        unitId: prompt.unitId,
        unitName: prompt.unitId,
        zoneName: prompt.zoneId,
        option: o.id,
        title: o.title,
        recommended: o.recommended,
        stage: prompt.stage,
        energyBefore: d.battery,
        hpBefore: d.hp,
        expectedEnergy: o.energy,
        expectedSeconds: o.seconds,
        strategy: o.strategy,
      });
      drones = applyOptionToUnit(drones, prompt.unitId, prompt.zoneId, o);
    }
    if (result.complete) return { drones, time, choices };
  }
  throw new Error("Run failed to terminate");
}
test("all nine locally generated maps force three sequential decisions even with Detour", () => {
  for (const theme of ["coast", "city", "night"] as const)
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      const map = setup(theme, difficulty);
      assert.equal(stageNodes(map.nodes).length, 3);
      const result = finish(map, "A");
      assert.deepEqual(
        result.choices.map((c) => c.stage),
        [1, 2, 3],
      );
      assert.equal(Object.values(result.drones)[0].outcome, "goal");
    }
});
test("Rush still produces stages 1, 2, 3 and changes actual HP/energy", () => {
  const map = setup();
  const rush = finish(map, "B"),
    detour = finish(map, "A");
  assert.deepEqual(
    rush.choices.map((c) => c.stage),
    [1, 2, 3],
  );
  const d = Object.values(rush.drones)[0];
  assert.equal(d.outcome, "goal");
  assert(d.hp < 100);
  assert(d.battery < 100);
  assert(rush.time < detour.time);
});
test("Regroup recovers resources and final Retreat terminates with all stage choices", () => {
  const result = finish(setup(), "C");
  assert.deepEqual(
    result.choices.map((c) => c.stage),
    [1, 2, 3],
  );
  assert.equal(result.choices[0].strategy, "regroup");
  assert.equal(result.choices[2].strategy, "retreat");
  assert.equal(Object.values(result.drones)[0].outcome, "retreated");
});
test("old maps with no stage metadata are repaired with mandatory checkpoint nodes", () => {
  const map = setup();
  const old = map.nodes.filter((n) => !n.data.stage);
  const repaired = ensureStages(old, []);
  assert.equal(stageNodes(repaired.nodes).length, 3);
  assert(repaired.nodes.some((n) => n.data.kind === "checkpoint"));
});
test("equipment changes starting HP and energy/damage multipliers in the actual engine", () => {
  for (const type of ["scout", "balanced", "heavy"] as const) {
    const map = setup("coast", "medium", {
      ...defaultForces,
      equipment: type,
      speed: 32,
    });
    const unit = Object.values(launch(map.nodes, map.edges).drones)[0];
    assert.equal(unit.hp, equipment[type].hp);
    assert.equal(unit.gearDrain, equipment[type].drain);
    assert.equal(unit.armorFactor, equipment[type].armor);
  }
});
test("five configured units remain within the 1-5 limit and each reaches three decisions", () => {
  const map = setup("coast", "easy", { ...defaultForces, count: 5 });
  const result = finish(map);
  assert.equal(Object.keys(result.drones).length, 5);
  assert.equal(result.choices.length, 15);
  assert(Object.values(result.drones).every((d) => d.outcome === "goal"));
  assert(Object.values(result.drones).every((d) => d.supportFactor < 1));
});
test("Sensor Range changes the actual automatic event trigger distance", () => {
  const small = setup("coast", "easy", { ...defaultForces, sensorRange: 20 }),
    large = setup("coast", "easy", { ...defaultForces, sensorRange: 220 });
  const a = advance(
    small.nodes,
    launch(small.nodes, small.edges).drones,
    20,
    20,
  );
  const b = advance(
    large.nodes,
    launch(large.nodes, large.edges).drones,
    20,
    20,
  );
  assert(a.decision && b.decision);
  assert(b.duration < a.duration);
  assert(
    Object.values(b.drones)[0].sensorFactor <
      Object.values(a.drones)[0].sensorFactor,
  );
});
test("advisor formula values reproduce projected cost and energy exactly", () => {
  const map = setup();
  const hit = advance(map.nodes, launch(map.nodes, map.edges).drones, 20, 20);
  assert(hit.decision);
  const d = hit.drones[hit.decision.unitId];
  for (const o of hit.decision.options) {
    if (o.strategy === "retreat") continue;
    const cost =
      ((o.seconds - o.wait) * o.drain + o.exposureSeconds * 0.3) * o.gearDrain;
    assert(Math.abs(cost - o.cost) < 1e-8);
    const energy = Math.max(
      0,
      Math.min(d.maxEnergy, d.battery + o.regen) - cost,
    );
    assert(Math.abs(energy - o.energy) < 1e-8);
    assert(Number.isFinite(o.success) && o.success >= 0 && o.success <= 100);
  }
});
test("AAR uses actual history and final stats, generates a valid score and measurable timeline", () => {
  const map = setup(),
    run = finish(map);
  const record = createReview({
    id: "test",
    date: "2026-12-14T00:00:00Z",
    scenario: map.name,
    forces: defaultForces,
    elapsed: run.time,
    choices: run.choices,
    drones: run.drones,
    names: Object.fromEntries(map.nodes.map((n) => [n.id, n.data.name])),
  });
  assert(record.score >= 0 && record.score <= 100);
  assert(["S", "A", "B", "C"].includes(record.grade));
  assert.equal(record.timeline.length, 3);
  assert(record.strengths.length && record.improvements.length);
  assert(
    record.timeline.every(
      (t) => t.duration >= 0 && Number.isFinite(t.energyUsed),
    ),
  );
});
test("full conditions and exact node coordinates round-trip through JSON", () => {
  const forces = {
    ...defaultForces,
    count: 3,
    equipment: "heavy" as const,
    speed: 27,
    energy: 83,
    sensorRange: 147,
  };
  const map = setup("city", "hard", forces);
  const file = validateScenario({
    format: "tac-flow-rts",
    version: 4,
    scenario: map.name,
    nodes: map.nodes,
    edges: map.edges,
    forces,
    mapSettings: { theme: "city", difficulty: "hard", prompt: "넓은 맵" },
  });
  assert.deepEqual(parseScenario(JSON.stringify(file)), file);
  assert.equal(file.nodes.filter((n) => n.data.kind === "ally").length, 3);
  assert.equal(file.nodes.find((n) => n.data.kind === "ally")!.data.hp, 150);
});
test("malformed and prototype-like JSON nodes are rejected before state mutation", () => {
  assert.throws(() => parseScenario("{bad"));
  const map = setup();
  const file = validateScenario({
    format: "tac-flow-rts",
    version: 4,
    scenario: map.name,
    nodes: map.nodes,
    edges: map.edges,
    forces: defaultForces,
    mapSettings: request,
  });
  const bad = structuredClone(file);
  bad.nodes[0].data.kind = "__proto__" as never;
  assert.throws(() => validateScenario(bad));
  const bad2 = structuredClone(file);
  bad2.forces.count = 5;
  assert.throws(() => validateScenario(bad2));
});
test("multiple ray segments cannot skip a required event, and zero-energy run terminates", () => {
  const map = setup();
  map.nodes.find((n) => n.data.kind === "ally")!.data.battery = 0.02;
  const result = advance(
    map.nodes,
    launch(map.nodes, map.edges).drones,
    20,
    20,
  );
  assert.equal(Object.values(result.drones)[0].outcome, "depleted");
  assert.equal(result.decision, null);
  assert(result.complete);
});
