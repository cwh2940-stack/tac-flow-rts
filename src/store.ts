import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { addEdge, applyEdgeChanges, applyNodeChanges } from "@xyflow/react";
import type { Edge, NodeChange, EdgeChange, Connection } from "@xyflow/react";
import { catalog, makeNode } from "./model.ts";
import type { Kind, NodeData, TacticalNode } from "./model.ts";
import { advance, launch, logAt, applyOptionToUnit } from "./simulation.ts";
import type { Decision, Choice, Drones } from "./gameTypes.ts";
import { configureUnits, defaultForces, validForces } from "./gameSettings.ts";
import type { ForceConfig } from "./gameSettings.ts";
import { presetMap, defaultMapSettings } from "./ai/localGenerator.ts";
import type { GameMap, MapRequest } from "./ai/localGenerator.ts";
import { createReview } from "./ai/review.ts";
import type { RunRecord } from "./ai/review.ts";
import { ensureStages } from "./stages.ts";
import { parseScenario, validateScenario } from "./serialization.ts";
export { catalog, makeNode };
export type { Kind, NodeData, TacticalNode };
type Status = "ready" | "running" | "paused" | "complete";
const base = presetMap(defaultMapSettings);
const initial = configureUnits(base.nodes, base.edges, defaultForces);
export const initialNodes = () => structuredClone(initial.nodes);
export const initialEdges = () => structuredClone(initial.edges);
const fresh = () => ({
  status: "ready" as Status,
  elapsed: 0,
  drones: {} as Drones,
  decision: null,
  choices: [] as Choice[],
  resultOpen: false,
  reviewId: null as string | null,
  activeId: null as string | null,
  visited: [] as string[],
});
type State = {
  nodes: TacticalNode[];
  edges: Edge[];
  selectedId: string | null;
  scenario: string;
  status: Status;
  elapsed: number;
  activeId: string | null;
  visited: string[];
  logs: string[];
  drones: Drones;
  decision: Decision | null;
  choices: Choice[];
  resultOpen: boolean;
  mapNotice: string;
  forces: ForceConfig;
  runForces: ForceConfig;
  mapSettings: MapRequest;
  history: RunRecord[];
  reviewId: string | null;
  latestRecordId: string | null;
  choose: (id: "A" | "B" | "C") => void;
  closeResult: () => void;
  showResult: (id?: string) => void;
  applyMap: (map: GameMap) => void;
  configure: (config: ForceConfig) => void;
  exportScenario: () => string;
  importScenario: (text: string) => void;
  onNodesChange: (c: NodeChange<TacticalNode>[]) => void;
  onEdgesChange: (c: EdgeChange[]) => void;
  connect: (c: Connection) => void;
  select: (id: string | null) => void;
  add: (kind: Kind) => void;
  update: (id: string, data: Partial<NodeData>) => void;
  remove: (id: string) => void;
  run: () => void;
  pause: () => void;
  reset: () => void;
  tick: (dt?: number) => void;
};
export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...fresh(),
      nodes: initialNodes(),
      edges: initialEdges(),
      selectedId: initial.nodes.find((n) => n.data.kind === "ally")!.id,
      scenario: base.name,
      logs: [logAt(0, base.notice)],
      mapNotice: "LOCAL · 3단계 분기 엔진",
      forces: { ...defaultForces },
      runForces: { ...defaultForces },
      mapSettings: { ...defaultMapSettings },
      history: [],
      latestRecordId: null,
      onNodesChange: (changes) => {
        const s = get();
        if (s.status === "running" || s.status === "paused") return;
        const remove = changes
          .filter((c) => c.type === "remove")
          .map((c) => c.id);
        if (
          remove.length &&
          s.nodes.filter(
            (n) => n.data.kind === "ally" && !remove.includes(n.id),
          ).length < 1
        )
          return;
        set({
          nodes: applyNodeChanges(changes, s.nodes),
          edges: s.edges.filter(
            (e) => !remove.includes(e.source) && !remove.includes(e.target),
          ),
          ...(remove.length
            ? {
                ...fresh(),
                forces: {
                  ...s.forces,
                  count: s.nodes.filter(
                    (n) => n.data.kind === "ally" && !remove.includes(n.id),
                  ).length,
                },
                selectedId: null,
              }
            : {}),
        });
      },
      onEdgesChange: (c) => {
        if (!["running", "paused"].includes(get().status))
          set((s) => ({ edges: applyEdgeChanges(c, s.edges) }));
      },
      connect: (c) => {
        if (
          !["running", "paused"].includes(get().status) &&
          c.source !== c.target
        )
          set((s) => ({
            edges: addEdge(
              { ...c, type: "smoothstep", animated: true },
              s.edges,
            ),
          }));
      },
      select: (id) =>
        set((s) => ({
          selectedId: id,
          nodes: s.nodes.map((n) => ({ ...n, selected: n.id === id })),
        })),
      add: (kind) => {
        const s = get();
        if (["running", "paused"].includes(s.status)) return;
        if (kind === "ally") {
          if (s.forces.count >= 5) return;
          s.configure({ ...s.forces, count: s.forces.count + 1 });
          return;
        }
        const id = `${kind}-${crypto.randomUUID().slice(0, 7)}`;
        set({
          ...fresh(),
          nodes: [
            ...s.nodes.map((n) => ({ ...n, selected: false })),
            {
              ...makeNode(kind, id, {
                x: 200 + (s.nodes.length % 4) * 235,
                y: 300 + Math.floor(s.nodes.length / 4) * 160,
              }),
              selected: true,
            },
          ],
          selectedId: id,
        });
      },
      update: (id, data) => {
        if (["running", "paused"].includes(get().status)) return;
        set((s) => ({
          nodes: s.nodes.map((n) =>
            n.id === id ? { ...n, data: { ...n.data, ...data } } : n,
          ),
        }));
      },
      remove: (id) => {
        const s = get();
        if (["running", "paused"].includes(s.status)) return;
        const n = s.nodes.find((n) => n.id === id);
        if (n?.data.kind === "ally" && s.forces.count <= 1) return;
        set({
          ...fresh(),
          nodes: s.nodes.filter((n) => n.id !== id),
          edges: s.edges.filter((e) => e.source !== id && e.target !== id),
          selectedId: null,
          forces:
            n?.data.kind === "ally"
              ? { ...s.forces, count: s.forces.count - 1 }
              : s.forces,
        });
      },
      configure: (config) => {
        const s = get();
        if (["running", "paused"].includes(s.status)) return;
        const forces = validForces(config);
        const result = configureUnits(s.nodes, s.edges, forces);
        set({
          ...fresh(),
          ...result,
          forces,
          selectedId: result.nodes.find((n) => n.data.kind === "ally")!.id,
          logs: [
            logAt(
              0,
              `유닛 조건 적용 · ${forces.count}대 / ${forces.equipment} / Speed ${forces.speed} / Energy ${forces.energy} / Sensor ${forces.sensorRange}`,
            ),
          ],
        });
      },
      applyMap: (map) => {
        if (["running", "paused"].includes(get().status)) return;
        const stages = ensureStages(map.nodes, map.edges);
        const prepared = configureUnits(
          stages.nodes,
          stages.edges,
          get().forces,
        );
        set({
          ...fresh(),
          ...prepared,
          scenario: map.name,
          selectedId: prepared.nodes.find((n) => n.data.kind === "ally")!.id,
          mapSettings: { ...map.settings },
          mapNotice: "LOCAL · " + map.notice,
          logs: [logAt(0, map.notice), logAt(0, map.description)],
        });
      },
      run: () => {
        const s = get();
        if (s.decision) return;
        if (s.status === "paused") {
          set({
            status: "running",
            logs: [...s.logs, logAt(s.elapsed, "게임 재개")].slice(-300),
          });
          return;
        }
        const prepared = ensureStages(s.nodes, s.edges);
        const result = launch(prepared.nodes, prepared.edges);
        if (result.error) {
          set({
            logs: [...s.logs, logAt(s.elapsed, result.error)].slice(-300),
          });
          return;
        }
        set({
          ...fresh(),
          ...prepared,
          status: "running",
          drones: result.drones,
          runForces: { ...s.forces, count: Object.keys(result.drones).length },
          logs: result.logs,
          activeId: Object.keys(result.drones)[0] ?? null,
        });
      },
      pause: () => {
        const s = get();
        if (s.status === "running")
          set({
            status: "paused",
            logs: [...s.logs, logAt(s.elapsed, "게임 일시정지")].slice(-300),
          });
      },
      reset: () =>
        set({
          ...fresh(),
          logs: [logAt(0, "라운드 초기화 · 저장된 기록과 조건은 유지합니다.")],
        }),
      tick: (dt = 0.05) => {
        const s = get();
        if (s.status !== "running" || !Number.isFinite(dt) || dt <= 0) return;
        const r = advance(s.nodes, s.drones, dt, s.elapsed + dt);
        const elapsed = s.elapsed + r.duration;
        const logs = [...s.logs, ...r.logs];
        let history = s.history,
          reviewId = s.reviewId,
          latestRecordId = s.latestRecordId;
        if (r.complete) {
          const report = createReview({
            id: crypto.randomUUID(),
            date: new Date().toISOString(),
            scenario: s.scenario,
            forces: s.runForces,
            elapsed,
            choices: s.choices,
            drones: r.drones,
            names: Object.fromEntries(s.nodes.map((n) => [n.id, n.data.name])),
          });
          history = [report, ...s.history].slice(0, 30);
          reviewId = report.id;
          latestRecordId = report.id;
          logs.push(
            logAt(
              elapsed,
              `AAR 자동 저장 · ${report.score}점 / ${report.grade}등급`,
            ),
          );
        }
        set({
          elapsed,
          drones: r.drones,
          status: r.complete ? "complete" : r.decision ? "paused" : "running",
          decision: r.decision,
          resultOpen: r.complete,
          history,
          reviewId,
          latestRecordId,
          logs: logs.slice(-300),
          activeId: r.complete
            ? null
            : (Object.keys(r.drones).find(
                (id) => r.drones[id].outcome === "playing",
              ) ?? null),
        });
      },
      choose: (optionId) => {
        const s = get();
        if (!s.decision) return;
        const { unitId, zoneId, options, stage } = s.decision;
        const o = options.find((o) => o.id === optionId);
        if (!o?.available) return;
        const d = s.drones[unitId];
        const choice: Choice = {
          time: s.elapsed,
          unitId,
          unitName: s.nodes.find((n) => n.id === unitId)!.data.name,
          zoneName: s.nodes.find((n) => n.id === zoneId)!.data.name,
          option: optionId,
          title: o.title,
          recommended: o.recommended,
          stage,
          energyBefore: d.battery,
          hpBefore: d.hp,
          expectedEnergy: o.energy,
          expectedSeconds: o.seconds,
          strategy: o.strategy,
        };
        set({
          drones: applyOptionToUnit(s.drones, unitId, zoneId, o),
          choices: [...s.choices, choice],
          decision: null,
          status: "running",
          logs: [
            ...s.logs,
            logAt(
              s.elapsed,
              `${choice.unitName} · ${stage}단계 Option ${optionId} ${o.title}`,
            ),
          ].slice(-300),
        });
      },
      closeResult: () => set({ resultOpen: false }),
      showResult: (id) => {
        const record = id ?? get().latestRecordId;
        if (record && get().history.some((r) => r.id === record))
          set({ reviewId: record, resultOpen: true });
      },
      exportScenario: () => {
        const s = get();
        const data = validateScenario({
          format: "tac-flow-rts",
          version: 4,
          scenario: s.scenario,
          nodes: s.nodes,
          edges: s.edges,
          forces: s.forces,
          mapSettings: s.mapSettings,
        });
        return JSON.stringify(data, null, 2);
      },
      importScenario: (text) => {
        if (["running", "paused"].includes(get().status))
          throw new Error("게임을 초기화한 뒤 불러오세요.");
        const file = parseScenario(text);
        set({
          ...fresh(),
          nodes: file.nodes,
          edges: file.edges,
          scenario: file.scenario,
          forces: file.forces,
          mapSettings: file.mapSettings,
          selectedId: file.nodes.find((n) => n.data.kind === "ally")!.id,
          mapNotice: "LOCAL · JSON 조건 복원",
          logs: [
            logAt(
              0,
              "JSON의 유닛 조건·노드·맵 설정을 복원했습니다. 이전 실행 기록은 유지합니다.",
            ),
          ],
        });
      },
    }),
    {
      name: "tac-flow-v1",
      version: 4,
      storage: createJSONStorage(() => ({
        getItem: (key) => {
          try {
            return localStorage.getItem(key);
          } catch {
            return null;
          }
        },
        setItem: (key, value) => {
          try {
            if (localStorage.getItem(key) !== value)
              localStorage.setItem(key, value);
          } catch {
            window.dispatchEvent(new Event("tac-storage-warning"));
          }
        },
        removeItem: (key) => localStorage.removeItem(key),
      })),
      migrate: (value) => {
        const old = value as Partial<State>;
        const nodes = (old.nodes ?? initialNodes()).map((n) => ({
          ...n,
          type: "tactical" as const,
          data: {
            ...n.data,
            hp: n.data.hp ?? 100,
            equipment: n.data.equipment ?? ("balanced" as const),
          },
        }));
        const count = Math.max(
          1,
          Math.min(5, nodes.filter((n) => n.data.kind === "ally").length),
        );
        return {
          nodes,
          edges: old.edges ?? initialEdges(),
          scenario: old.scenario ?? base.name,
          selectedId: old.selectedId ?? null,
          forces: { ...defaultForces, ...old.forces, count },
          mapSettings: old.mapSettings ?? defaultMapSettings,
          history: old.history ?? [],
          latestRecordId: old.latestRecordId ?? null,
          mapNotice: "LOCAL · 이전 맵 복원 / 실행 시 3단계 보장",
        };
      },
      partialize: (s) => ({
        nodes: s.nodes,
        edges: s.edges,
        scenario: s.scenario,
        selectedId: s.selectedId,
        forces: s.forces,
        mapSettings: s.mapSettings,
        history: s.history,
        latestRecordId: s.latestRecordId,
        mapNotice: s.mapNotice,
      }),
    },
  ),
);
