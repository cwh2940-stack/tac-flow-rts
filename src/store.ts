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
import {createPracticeMap} from "./tutorial.ts";
import type {PracticeProgress} from "./tutorial.ts";
import {easyDefaultName,easyDefaultDescription,easyScenarioName,gradeNames} from "./language.ts";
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
  practice: PracticeProgress|null;
  practiceBackup: GameSnapshot|null;
  practiceReport: RunRecord|null;
  practiceIntroOpen:boolean;
  tutorialSeen:boolean;
  tutorialCompleted:boolean;
  openPracticeIntro:()=>void;
  closePracticeIntro:()=>void;
  beginPractice:()=>void;
  exitPractice:()=>void;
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
type GameSnapshot=Pick<State,'nodes'|'edges'|'selectedId'|'scenario'|'status'|'elapsed'|'activeId'|'visited'|'logs'|'drones'|'decision'|'choices'|'resultOpen'|'reviewId'|'mapNotice'|'forces'|'runForces'|'mapSettings'>;
const snapshotKeys=['nodes','edges','selectedId','scenario','status','elapsed','activeId','visited','logs','drones','decision','choices','resultOpen','reviewId','mapNotice','forces','runForces','mapSettings'] as const;
function snapshotGame(s:State):GameSnapshot{return structuredClone(Object.fromEntries(snapshotKeys.map(key=>[key,s[key]]))) as GameSnapshot;}
export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...fresh(),
      practice:null,practiceBackup:null,practiceReport:null,practiceIntroOpen:false,tutorialSeen:false,tutorialCompleted:false,
      openPracticeIntro:()=>{const s=get();set({practiceIntroOpen:true,...(s.status==='running'?{status:'paused' as Status}:{})});},
      closePracticeIntro:()=>set({practiceIntroOpen:false,tutorialSeen:true}),
      beginPractice:()=>{const s=get();const backup=s.practiceBackup??snapshotGame(s);if(backup.status==='running')backup.status='paused';const map=createPracticeMap();const prepared=configureUnits(map.nodes,map.edges,{...defaultForces});set({...fresh(),...prepared,forces:{...defaultForces},runForces:{...defaultForces},mapSettings:map.settings,scenario:map.name,selectedId:prepared.nodes.find(n=>n.data.kind==='ally')!.id,mapNotice:map.notice,logs:[logAt(0,'처음 한 판을 시작합니다. 위쪽 안내 버튼을 차례대로 눌러보세요.')],practice:{step:'setup'},practiceBackup:backup,practiceReport:null,practiceIntroOpen:false,tutorialSeen:true});},
      exitPractice:()=>{const s=get();if(!s.practiceBackup){set({practice:null,practiceIntroOpen:false});return;}set({...s.practiceBackup,practice:null,practiceBackup:null,practiceReport:null,practiceIntroOpen:false,tutorialSeen:true,tutorialCompleted:s.tutorialCompleted||s.practice?.step==='done'||s.status==='complete'});},
      nodes: initialNodes(),
      edges: initialEdges(),
      selectedId: initial.nodes.find((n) => n.data.kind === "ally")!.id,
      scenario: base.name,
      logs: [logAt(0, base.notice)],
      mapNotice: "세 번 고르는 게임",
      forces: { ...defaultForces },
      runForces: { ...defaultForces },
      mapSettings: { ...defaultMapSettings },
      history: [],
      latestRecordId: null,
      onNodesChange: (changes) => {
        const s = get();
        if (s.status === "running" || s.status === "paused" || s.practice) return;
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
        if (!get().practice && !["running", "paused"].includes(get().status))
          set((s) => ({ edges: applyEdgeChanges(c, s.edges) }));
      },
      connect: (c) => {
        if (
          !get().practice && !["running", "paused"].includes(get().status) &&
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
        if (s.practice || ["running", "paused"].includes(s.status)) return;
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
        if (get().practice || ["running", "paused"].includes(get().status)) return;
        set((s) => ({
          nodes: s.nodes.map((n) =>
            n.id === id ? { ...n, data: { ...n.data, ...data } } : n,
          ),
        }));
      },
      remove: (id) => {
        const s = get();
        if (s.practice || ["running", "paused"].includes(s.status)) return;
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
        const forces = validForces(s.practice?{...config,count:1}:config);
        const result = configureUnits(s.nodes, s.edges, forces);
        set({
          ...fresh(),
          ...result,
          forces,
          ...(s.practice?{practice:{step:'map' as const}}:{}),
          selectedId: result.nodes.find((n) => n.data.kind === "ally")!.id,
          logs: [
            logAt(
              0,
              `캐릭터 설정 완료 · ${forces.count}개 / 빠르기 ${forces.speed} / 에너지 ${forces.energy}% / 감지 거리 ${forces.sensorRange}`,
            ),
          ],
        });
      },
      applyMap: (requestedMap) => {
        const map=get().practice?createPracticeMap():requestedMap;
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
          ...(get().practice?{practice:{step:"play" as const}}:{}),
          selectedId: prepared.nodes.find((n) => n.data.kind === "ally")!.id,
          mapSettings: { ...map.settings },
          mapNotice: map.notice,
          logs: [logAt(0, map.notice), logAt(0, map.description)],
        });
      },
      run: () => {
        const s = get();
        if (s.decision) return;
        if(s.practice&&['setup','map','review','done'].includes(s.practice.step))return;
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
          ...(s.practice?{practice:{step:"playing" as const}}:{}),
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
      reset:()=>{if(get().practice){get().beginPractice();return;}set({...fresh(),logs:[logAt(0,'처음 상태로 돌아왔습니다. 기록과 설정은 그대로 남아 있습니다.')]});},
      tick: (dt = 0.05) => {
        const s = get();
        if (s.status !== "running" || !Number.isFinite(dt) || dt <= 0) return;
        const r = advance(s.nodes, s.drones, dt, s.elapsed + dt);
        const elapsed = s.elapsed + r.duration;
        const logs = [...s.logs, ...r.logs];
        let practiceReport=s.practiceReport;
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
          if(s.practice){practiceReport=report;}else{history=[report,...s.history].slice(0,30);latestRecordId=report.id;}
          reviewId=report.id;
          logs.push(
            logAt(
              elapsed,
              `${s.practice?'연습 결과':'게임 결과 저장'} · ${report.score}점 / ${gradeNames[report.grade]}`,
            ),
          );
        }
        set({
          elapsed,
          drones: r.drones,
          status: r.complete ? "complete" : r.decision ? "paused" : "running",
          decision: r.decision,
          practiceReport,
          ...(s.practice?{practice:{step:r.complete?"review" as const:r.decision?"decision" as const:"playing" as const}}:{}),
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
          ...(s.practice?{practice:{step:"playing" as const}}:{}),
          decision: null,
          status: "running",
          logs: [
            ...s.logs,
            logAt(
              s.elapsed,
              `${choice.unitName} · ${stage}번째 선택 · ${o.title}`,
            ),
          ].slice(-300),
        });
      },
      closeResult:()=>set(s=>({resultOpen:false,...(s.practice?{practice:{step:'done' as const},tutorialCompleted:true}:{})})),
      showResult: (id) => {
        if(get().practice&&get().practiceReport){set({resultOpen:true,reviewId:get().practiceReport!.id});return;}
        const record = id ?? get().latestRecordId;
        if (record && get().history.some((r) => r.id === record))
          set({ reviewId: record, resultOpen: true });
      },
      exportScenario: () => {
        const current=get();const s=current.practiceBackup??current;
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
        if(get().practice)throw new Error("연습을 마친 뒤 설정 파일을 불러오세요.");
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
          mapNotice: "설정 파일을 불러왔어요",
          logs: [
            logAt(
              0,
              "게임판과 캐릭터 설정을 불러왔어요. 지난 기록은 그대로 남아 있어요.",
            ),
          ],
        });
      },
    }),
    {
      name: "tac-flow-v1",
      version: 6,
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
            name:easyDefaultName(n.data.name,n.data.kind),
            description:easyDefaultDescription(n.data.description),
          },
        }));
        const count = Math.max(
          1,
          Math.min(5, nodes.filter((n) => n.data.kind === "ally").length),
        );
        return {
          nodes,
          edges: old.edges ?? initialEdges(),
          scenario: easyScenarioName(old.scenario ?? base.name),
          selectedId: old.selectedId ?? null,
          forces: { ...defaultForces, ...old.forces, count },
          mapSettings: old.mapSettings ?? defaultMapSettings,
          history: old.history ?? [],
          latestRecordId: old.latestRecordId ?? null,
          tutorialSeen:old.tutorialSeen??false,tutorialCompleted:old.tutorialCompleted??false,
          mapNotice: "저장된 게임판을 불러왔어요",
        };
      },
      partialize:(s)=>{const saved=s.practiceBackup??s;return {nodes:saved.nodes,edges:saved.edges,scenario:saved.scenario,selectedId:saved.selectedId,forces:saved.forces,mapSettings:saved.mapSettings,history:s.history,latestRecordId:s.latestRecordId,mapNotice:saved.mapNotice,tutorialSeen:s.tutorialSeen,tutorialCompleted:s.tutorialCompleted};},
    },
  ),
);
