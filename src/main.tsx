import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Handle,
  Position,
  MiniMap,
  useReactFlow,
  MarkerType,
} from "@xyflow/react";
import type { NodeProps } from "@xyflow/react";
import {
  Battery,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CloudLightning,
  Crosshair,
  Expand,
  Flag,
  Focus,
  GitBranch,
  GripVertical,
  Layers,
  Map,
  Maximize2,
  Minus,
  MousePointer2,
  Navigation,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Settings2,
  Shield,
  Signal,
  Sparkles,
  Swords,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { catalog, useStore } from "./store";
import type { Kind, TacticalNode } from "./store";
import "@xyflow/react/dist/style.css";
import "./styles.css";
import { WorkspaceTools } from "./RunTools";
import { DecisionModal, ResultModal, GenerateModal } from "./GameModals";
import { TacticalMap } from "./TacticalMap";

const icons = {
  start: Play,
  success: Flag,
  fail: X,
  ally: Navigation,
  enemy: Navigation,
  target: Crosshair,
  weather: CloudLightning,
  jamming: Radio,
  ambush: Swords,
  checkpoint: Flag,
};
const clock = (time: number) => {
  const n = Math.floor(time);
  return `${Math.floor(n / 60)
    .toString()
    .padStart(2, "0")}:${(n % 60).toString().padStart(2, "0")}`;
};

function TacticalCard({ data, id, selected }: NodeProps<TacticalNode>) {
  const Icon = icons[data.kind];
  const active = useStore((s) => s.activeId === id);
  const battery = useStore((s) => s.drones[id]?.battery ?? data.battery);
  const meta = catalog[data.kind];
  return (
    <div
      className={`tactical-node ${meta.color} ${selected ? "selected" : ""} ${active ? "active" : ""}`}
    >
      {data.kind !== "start" && (
        <Handle type="target" position={Position.Left} />
      )}
      <div className="node-top">
        <span>
          <i />
          {meta.category}
        </span>
        <span>{id.slice(-2).toUpperCase()}</span>
      </div>
      <div className="node-title">
        <div className="node-icon">
          <Icon size={19} />
        </div>
        <div>
          <strong>{data.name}</strong>
          <small>{meta.ko}</small>
        </div>
      </div>
      <div className="node-meta">
        {data.kind === "ally" ? (
          <>
            <span>
              <Zap size={11} />
              {data.speed} u/s
            </span>
            <span>
              <Battery size={12} />
              {battery.toFixed(1)}%
            </span>
          </>
        ) : ["jamming", "enemy", "weather", "ambush", "checkpoint"].includes(
            data.kind,
          ) ? (
          <>
            <span>SENSOR FIELD</span>
            <span>R {data.radius}u</span>
          </>
        ) : data.kind === "start" ? (
          <>
            <span>ENTRY POINT</span>
            <span className="green-text">READY</span>
          </>
        ) : (
          <>
            <span>{data.kind === "target" ? "OBJECTIVE" : "CONDITION"}</span>
            <span>{data.kind === "target" ? "GOAL" : "CONFIGURED"}</span>
          </>
        )}
      </div>
      {!["success", "fail"].includes(data.kind) && (
        <Handle type="source" position={Position.Right} />
      )}
    </div>
  );
}
const nodeTypes = { tactical: TacticalCard };

function Header({ onAI, onHelp }: { onAI: () => void; onHelp: () => void }) {
  const s = useStore();
  return (
    <>
      <header className="header">
        <a className="brand" href="#">
          <div className="brand-mark">
            <Crosshair size={23} />
          </div>
          <b>
            TAC<span>—</span>FLOW
          </b>
          <span className="version">GAME 0.4</span>
        </a>
        <div className="header-center">
          <span className="environment-dot" />
          FICTIONAL RTS · STRATEGY SANDBOX
        </div>
        <div className="header-right">
          <span className="saved" title={s.mapNotice}>
            <span className="source-chip">LOCAL AI</span>
            <CheckCheck size={14} /> 로컬 자동 저장
          </span>
          <button className="icon-button" title="사용 도움말" onClick={onHelp}>
            <CircleHelp size={18} />
          </button>
          <div className="avatar">OP</div>
        </div>
      </header>
      <div className="mission-bar">
        <div className="mission-name">
          <span className="mission-folder">
            <GitBranch size={19} />
          </span>
          <div>
            <span className="eyebrow">WORKSPACE / SCENARIO 01</span>
            <h1>
              {s.scenario}
              <span className="outline-tag">GAME</span>
            </h1>
          </div>
        </div>
        <div className="mission-actions">
          <button
            className="button ai-button"
            onClick={onAI}
            disabled={s.status === "running" || s.status === "paused"}
          >
            <Sparkles size={15} /> AI 시나리오 생성{" "}
            <span className="tiny-tag">MAP</span>
          </button>
          <span className="separator" />
          <div className="playback">
            <button
              title="재생 초기화"
              className="icon-button"
              onClick={s.reset}
            >
              <RotateCcw size={16} />
            </button>
            {s.status === "complete" && (
              <button
                className="button result-reopen"
                onClick={() => s.showResult()}
              >
                결과 보기
              </button>
            )}
            <span className="timer">{clock(s.elapsed)}</span>
            <button
              className={`button run-button ${s.status === "running" ? "is-running" : ""}`}
              onClick={s.status === "running" ? s.pause : s.run}
            >
              {s.status === "running" ? (
                <Pause size={14} />
              ) : (
                <Play size={14} fill="currentColor" />
              )}
              {s.status === "running"
                ? "일시정지"
                : s.status === "paused"
                  ? "이어 실행"
                  : "시뮬레이션 실행"}
            </button>
          </div>
        </div>
      </div>
      <WorkspaceTools />
    </>
  );
}

function Palette() {
  const [query, setQuery] = useState("");
  const add = useStore((s) => s.add);
  const nodes = useStore((s) => s.nodes);
  const running = useStore(
    (s) => s.status === "running" || s.status === "paused",
  );
  return (
    <aside className="palette">
      <div className="panel-heading">
        <span>
          <Layers size={15} /> Node Palette
        </span>
        <span className="count">{Object.keys(catalog).length}</span>
      </div>
      <p className="panel-description">
        노드를 추가하고 시나리오를 설계하세요.
      </p>
      <div className="search">
        <Search size={14} />
        <input
          aria-label="노드 검색"
          placeholder="노드 검색..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <kbd>/</kbd>
      </div>
      <div className="palette-groups">
        {["SCENARIO", "ENTITY", "EVENT"].map((group, i) => (
          <section className="palette-group" key={group}>
            <div className="group-label">
              <span>{group}</span>
              <span>0{i + 1}</span>
            </div>
            {(Object.keys(catalog) as Kind[])
              .filter(
                (k) =>
                  catalog[k].category === group &&
                  `${catalog[k].label} ${catalog[k].ko}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
              )
              .map((kind) => {
                const Icon = icons[kind];
                return (
                  <button
                    disabled={running}
                    key={kind}
                    className={`palette-item ${catalog[kind].color}`}
                    onClick={() => add(kind)}
                    title={`${catalog[kind].label} 추가`}
                  >
                    <div className="palette-icon">
                      <Icon size={17} />
                    </div>
                    <div>
                      <strong>{catalog[kind].label}</strong>
                      <small>{catalog[kind].ko}</small>
                    </div>
                    <Plus className="add-icon" size={14} />
                  </button>
                );
              })}
          </section>
        ))}
      </div>
      <div className="palette-bottom">
        <div className="hint-symbol">
          <MousePointer2 size={17} />
        </div>
        <p>
          클릭하여 노드 추가
          <br />
          <span>핸들을 드래그하여 연결</span>
        </p>
      </div>
      <div className="palette-summary">
        <span>SCENARIO NODES</span>
        <b>
          {String(nodes.length).padStart(2, "0")} <span>/ 99</span>
        </b>
      </div>
    </aside>
  );
}

function NodeEditor() {
  const s = useStore();
  const flow = useReactFlow();
  const [minimap, setMinimap] = useState(true);
  useEffect(() => {
    const timer = setTimeout(
      () => flow.fitView({ padding: 0.22, duration: 250 }),
      80,
    );
    return () => clearTimeout(timer);
  }, [s.nodes.length, flow]);
  return (
    <section className="editor">
      <div className="section-bar">
        <div className="section-title">
          <GitBranch size={15} />
          <b>Scenario Editor</b>
          <span className="section-subtitle">노드 기반 시나리오</span>
        </div>
        <div className="section-meta">
          <span className="status-dot" />
          LIVE SYNC <span className="thin-divider" />
          {s.nodes.length} nodes <span>·</span> {s.edges.length} connections
          <button
            title="전체 노드 보기"
            className="icon-button"
            onClick={() => flow.fitView({ padding: 0.2, duration: 300 })}
          >
            <Maximize2 size={14} />
          </button>
        </div>
      </div>
      <div className="flow-wrapper">
        <div className="canvas-label">
          <span className="small-square" />
          SCENARIO FLOW<span>01</span>
        </div>
        <ReactFlow<TacticalNode>
          nodes={s.nodes}
          edges={s.edges}
          nodeTypes={nodeTypes}
          onNodesChange={s.onNodesChange}
          onEdgesChange={s.onEdgesChange}
          onConnect={s.connect}
          onNodeClick={(_, node) => s.select(node.id)}
          onPaneClick={() => s.select(null)}
          fitView
          fitViewOptions={{ padding: 0.22 }}
          minZoom={0.3}
          maxZoom={1.6}
          nodesDraggable={s.status !== "running" && s.status !== "paused"}
          nodesConnectable={s.status !== "running" && s.status !== "paused"}
          deleteKeyCode={["Backspace", "Delete"]}
          defaultEdgeOptions={{
            type: "smoothstep",
            style: { stroke: "#365448", strokeWidth: 1.5 },
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: "#456d5c",
              width: 13,
              height: 13,
            },
          }}
          proOptions={{ hideAttribution: true }}
          colorMode="dark"
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1}
            color="#25332f"
          />
          {minimap && (
            <MiniMap
              nodeColor={(n) =>
                catalog[(n as TacticalNode).data.kind].color === "amber"
                  ? "#b38a46"
                  : "#2d8065"
              }
              maskColor="rgba(11,17,23,.75)"
              pannable
              zoomable
            />
          )}
        </ReactFlow>
        <div className="canvas-bottom">
          <div className="canvas-controls">
            <button title="선택 도구" className="selected-tool">
              <MousePointer2 size={16} />
            </button>
            <span />
            <button title="확대" onClick={() => flow.zoomIn({ duration: 150 })}>
              <Plus size={16} />
            </button>
            <button
              title="축소"
              onClick={() => flow.zoomOut({ duration: 150 })}
            >
              <Minus size={16} />
            </button>
            <button
              title="캔버스 맞춤"
              onClick={() => flow.fitView({ padding: 0.22, duration: 300 })}
            >
              <Expand size={15} />
            </button>
            <span />
            <button
              title="미니맵 표시 전환"
              onClick={() => setMinimap(!minimap)}
            >
              <Map size={16} />
            </button>
          </div>
          <span className="canvas-help">스크롤로 확대 · 드래그로 이동</span>
        </div>
      </div>
      <div className="editor-footer">
        <span>
          <span className="status-dot" />
          {s.status === "running"
            ? "게임 시뮬레이션 실행 중"
            : s.status === "paused"
              ? "재생 일시정지"
              : s.status === "complete"
                ? "게임 종료"
                : "편집 모드"}
        </span>
        <span>
          React Flow <span className="footer-version">12</span>
          <span className="thin-divider" />
          GRID 20 × 20
        </span>
      </div>
    </section>
  );
}

function Inspector() {
  const s = useStore();
  const node = s.nodes.find((n) => n.id === s.selectedId);
  const [tab, setTab] = useState("properties");
  if (!node)
    return (
      <aside className="inspector">
        <div className="panel-heading">
          <span>
            <Settings2 size={15} />
            Inspector
          </span>
        </div>
        <div className="inspector-empty">
          <MousePointer2 size={26} />
          <h3>노드를 선택하세요</h3>
          <p>
            캔버스에서 노드를 클릭하면
            <br />
            세부 설정을 수정할 수 있습니다.
          </p>
        </div>
      </aside>
    );
  const d = node.data;
  const Icon = icons[d.kind];
  const telemetry = s.drones[node.id];
  const patch = (data: Partial<typeof d>) => s.update(node.id, data);
  const numeric = (
    label: string,
    key: "x" | "y" | "speed" | "radius" | "hp",
    unit: string,
    max = 10000,
  ) => (
    <label className="field">
      {label}
      <div className="input-with-unit">
        <input
          aria-label={label}
          type="number"
          min={key === "x" || key === "y" ? -100000 : 0}
          max={max}
          value={d[key]}
          onChange={(e) => {
            const value = e.target.valueAsNumber;
            if (Number.isFinite(value))
              patch({
                [key]: Math.min(
                  max,
                  Math.max(key === "x" || key === "y" ? -100000 : 0, value),
                ),
              });
          }}
        />
        <span>{unit}</span>
      </div>
    </label>
  );
  return (
    <aside className="inspector">
      <div className="panel-heading">
        <span>
          <Settings2 size={15} />
          Inspector
        </span>
        <button
          className="icon-button"
          title="선택 해제"
          onClick={() => s.select(null)}
        >
          <X size={15} />
        </button>
      </div>
      <div className={`inspector-node ${catalog[d.kind].color}`}>
        <div className="inspector-icon">
          <Icon size={23} />
        </div>
        <div>
          <strong>{d.name}</strong>
          <span>
            {catalog[d.kind].category} <i /> {node.id.toUpperCase()}
          </span>
        </div>
        <span className="node-color-dot" />
      </div>
      <div className="inspector-tabs">
        <button
          className={tab === "properties" ? "active-tab" : ""}
          onClick={() => setTab("properties")}
        >
          Properties
        </button>
        <button
          className={tab === "connections" ? "active-tab" : ""}
          onClick={() => setTab("connections")}
        >
          Connections{" "}
          <span>
            {
              s.edges.filter(
                (e) => e.source === node.id || e.target === node.id,
              ).length
            }
          </span>
        </button>
      </div>
      {tab === "connections" ? (
        <div className="connection-list">
          <div className="group-label">CONNECTED NODES</div>
          {s.edges
            .filter((e) => e.source === node.id || e.target === node.id)
            .map((e) => (
              <button
                key={e.id}
                onClick={() =>
                  s.select(e.source === node.id ? e.target : e.source)
                }
              >
                <GitBranch size={14} />
                {
                  s.nodes.find(
                    (n) =>
                      n.id === (e.source === node.id ? e.target : e.source),
                  )?.data.name
                }
                <ChevronRight size={14} />
              </button>
            ))}
          {!s.edges.some(
            (e) => e.source === node.id || e.target === node.id,
          ) && <p>연결된 노드가 없습니다.</p>}
        </div>
      ) : (
        <fieldset
          className="inspector-fields"
          disabled={s.status === "running" || s.status === "paused"}
        >
          {telemetry && (
            <div className="telemetry-box">
              <div className="group-label">
                LIVE TELEMETRY{" "}
                <span>
                  {telemetry.arrived
                    ? "ARRIVED"
                    : telemetry.failed
                      ? "STOPPED"
                      : s.status.toUpperCase()}
                </span>
              </div>
              <b>
                {telemetry.x.toFixed(1)}, {telemetry.y.toFixed(1)} u
              </b>
              <span>
                HP {telemetry.hp.toFixed(0)} · 에너지{" "}
                {telemetry.battery.toFixed(1)}%
              </span>
              <progress max="100" value={telemetry.battery} />
            </div>
          )}
          <div className="form-section">
            <div className="group-label">
              GENERAL <ChevronDown size={12} />
            </div>
            <label className="field">
              노드 이름{" "}
              <input
                value={d.name}
                maxLength={50}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </label>
            <div className="field">
              노드 유형{" "}
              <div className="readonly-field">
                <span className={catalog[d.kind].color}>
                  <Icon size={13} />
                  {catalog[d.kind].label}
                </span>
                <Shield size={12} />
              </div>
            </div>
          </div>
          <div className="form-section">
            <div className="group-label">
              POSITION <span>GAME UNITS</span>
            </div>
            <div className="field-row">
              {numeric("좌표 X", "x", "u", 100000)}
              {numeric("좌표 Y", "y", "u", 100000)}
            </div>
            <p className="field-hint">
              <Focus size={11} /> 게임 지도 기준 좌표
            </p>
          </div>
          <div className="form-section">
            <div className="group-label">
              PARAGAME UNITS <ChevronDown size={12} />
            </div>
            {numeric("HP", "hp", "HP", 200)}
            {numeric("이동 속도", "speed", "u/s", 100)}
            <label className="field battery-label">
              설정 에너지{" "}
              <span className="green-text">
                {d.battery}
                <small> %</small>
              </span>
              <input
                aria-label="에너지"
                type="range"
                min="0"
                max="100"
                value={d.battery}
                onChange={(e) => patch({ battery: Number(e.target.value) })}
              />
              <div className="range-labels">
                <span>0%</span>
                <span>50%</span>
                <span>100%</span>
              </div>
            </label>
            {numeric("구역 반경", "radius", "u")}
          </div>
          <div className="form-section description-section">
            <div className="group-label">DESCRIPTION</div>
            <label className="field">
              <textarea
                aria-label="설명"
                placeholder="노드에 대한 설명을 입력하세요..."
                rows={3}
                value={d.description}
                maxLength={500}
                onChange={(e) => patch({ description: e.target.value })}
              />
              <span className="char-count">{d.description.length} / 500</span>
            </label>
          </div>
        </fieldset>
      )}
      <div className="inspector-bottom">
        <span>
          <Check size={12} /> 변경 사항이 즉시 반영됩니다
        </span>
        <button
          disabled={s.status === "running" || s.status === "paused"}
          onClick={() => s.remove(node.id)}
        >
          <Trash2 size={13} /> 노드 삭제
        </button>
      </div>
    </aside>
  );
}

function App() {
  const [modal, setModal] = useState<"ai" | "help" | null>(null);
  const status = useStore((s) => s.status);
  const tick = useStore((s) => s.tick);

  useEffect(() => {
    if (status !== "running") return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      tick(Math.min((now - last) / 1000, 0.25));
      last = now;
    }, 50);
    return () => clearInterval(id);
  }, [status, tick]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModal(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  return (
    <div className="app-shell">
      <Header onAI={() => setModal("ai")} onHelp={() => setModal("help")} />
      <main className="workspace">
        <Palette />
        <div className="center-workspace">
          <ReactFlowProvider>
            <NodeEditor />
          </ReactFlowProvider>
          <div className="resize-divider">
            <GripVertical size={14} />
          </div>
          <TacticalMap />
        </div>
        <Inspector />
      </main>
      <footer className="global-footer">
        <span>
          <Shield size={11} />
          TAC-FLOW · FICTIONAL RTS GAME
          <span className="thin-divider" />
          LOCAL ENGINE 04
        </span>
        <span>
          <span className="status-dot" />
          SYSTEM OPERATIONAL
          <span className="thin-divider" />
          <Signal size={12} />
          LOCAL SESSION
        </span>
      </footer>
      <DecisionModal />
      <ResultModal />
      {modal === "ai" && <GenerateModal close={() => setModal(null)} />}{" "}
      {modal === "help" && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div
            className="modal help-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="icon-button modal-close"
              title="닫기"
              onClick={() => setModal(null)}
            >
              <X size={18} />
            </button>
            <span className="eyebrow green-text">QUICK START</span>
            <h2>시나리오 워크스페이스</h2>
            <ol>
              <li>왼쪽 팔레트에서 노드를 클릭해 추가합니다.</li>
              <li>노드 양옆 핸들을 드래그하여 연결합니다.</li>
              <li>노드를 선택하고 Inspector에서 속성을 수정합니다.</li>
              <li>실행 버튼으로 Spawn에서 Goal까지 Blue 유닛을 이동합니다.</li>
            </ol>
            <p>
              Delete로 선택 항목을 삭제합니다. 실행 중에는 노드 추가·삭제·연결이
              잠깁니다. 위험 구역에 진입하면 자동 정지하며 전략을 선택해야
              합니다. 필수 3단계 판단을 거친 뒤 Goal로 이동합니다. 유닛 조건과
              종료 기록은 브라우저에 자동 저장됩니다.
            </p>
            <div className="modal-notice">
              지도는 가상 게임 좌표계이며 X는 동쪽, Y는 북쪽입니다. 에너지와
              HP는 가상 게임 수식으로 감소합니다. 우회·돌파·후퇴 전략은 실제
              경로와 속도에 반영됩니다. Reset은 궤적과 에너지를 초기 설정으로
              되돌립니다.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
