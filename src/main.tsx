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
import {PracticeEntry,PracticeGuide} from "./PracticeGuide";
import {groupNames} from "./language";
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
          {groupNames[meta.category]}
        </span>
        <span>{data.stage ? `${data.stage}번째` : ""}</span>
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
              {data.speed} 거리/초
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
            <span>구역 범위</span>
            <span>반지름 {data.radius}</span>
          </>
        ) : data.kind === "start" ? (
          <>
            <span>출발 위치</span>
            <span className="green-text">준비됨</span>
          </>
        ) : (
          <>
            <span>{data.kind === "target" ? "목표" : "규칙"}</span>
            <span>{data.kind === "target" ? "도착점" : "설정됨"}</span>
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
          <span className="version">쉬운 게임 0.5</span>
        </a>
        <div className="header-center">
          <span className="environment-dot" />
          길을 고르며 배우는 가상 전략 게임
        </div>
        <div className="header-right">
          <span className="saved" title={s.mapNotice}>
            <span className="source-chip">인터넷 없이 실행</span>
            <CheckCheck size={14} /> 자동 저장
          </span>
          <PracticeEntry/>
          <button className="icon-button" title="사용 도움말" onClick={onHelp}>
            <CircleHelp size={18} />
          </button>
          <div className="avatar">나</div>
        </div>
      </header>
      <div className="mission-bar">
        <div className="mission-name">
          <span className="mission-folder">
            <GitBranch size={19} />
          </span>
          <div>
            <span className="eyebrow">지금 플레이할 게임판</span>
            <h1>
              {s.scenario}
              <span className="outline-tag">게임</span>
            </h1>
          </div>
        </div>
        <div className="mission-actions">
          <button
            className={`button ai-button ${s.practice?.step==="map"?"practice-target":""}`}
            data-practice-target="map"
            onClick={onAI}
            disabled={s.status === "running" || s.status === "paused" || (!!s.practice&&s.practice.step!=="map")}
          >
            <Sparkles size={15} /> 새 게임판 만들기{" "}
            <span className="tiny-tag">지도</span>
          </button>
          <span className="separator" />
          <div className="playback">
            <button
              title="처음부터 다시 하기"
              className="button reset-button"
              onClick={s.reset}
            >
              <RotateCcw size={16} />{s.practice?"연습 다시하기":"처음부터"}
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
              className={`button run-button ${s.status === "running" ? "is-running" : ""} ${s.practice?.step==="play"?"practice-target":""}`}
              data-practice-target="play"
              disabled={!!s.practice&&["setup","map","review","done"].includes(s.practice.step)}
              onClick={s.status === "running" ? s.pause : s.run}
            >
              {s.status === "running" ? (
                <Pause size={14} />
              ) : (
                <Play size={14} fill="currentColor" />
              )}
              {s.status === "running"
                ? "잠깐 멈추기"
                : s.status === "paused"
                  ? "계속하기"
                  : "게임 시작"}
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
    (s) => s.status === "running" || s.status === "paused" || !!s.practice,
  );
  return (
    <aside className="palette">
      <div className="panel-heading">
        <span>
          <Layers size={15} /> 지도에 추가하기
        </span>
        <span className="count">{Object.keys(catalog).length}</span>
      </div>
      <p className="panel-description">
        직접 지도를 꾸밀 때 사용하는 목록이에요.
      </p>
      <div className="search">
        <Search size={14} />
        <input
          aria-label="추가할 대상 찾기"
          placeholder="추가할 대상 찾기..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <kbd>/</kbd>
      </div>
      <div className="palette-groups">
        {["SCENARIO", "ENTITY", "EVENT"].map((group, i) => (
          <section className="palette-group" key={group}>
            <div className="group-label">
              <span>{groupNames[group]}</span>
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
          누르면 카드 추가
          <br />
          <span>카드 옆 점을 끌어서 연결</span>
        </p>
      </div>
      <div className="palette-summary">
        <span>지도 위 대상</span>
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
          <b>게임판 직접 수정하기</b>
          <span className="section-subtitle">카드를 연결해 지도 꾸미기</span>
        </div>
        <div className="section-meta">
          <span className="status-dot" />
          바로 반영됨 <span className="thin-divider" />
          {s.nodes.length} 개 카드 <span>·</span> {s.edges.length} 개 연결
          <button
            title="카드 전체 보기"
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
          이동 순서 카드<span>01</span>
        </div>
        <ReactFlow<TacticalNode>
          ariaLabelConfig={{'minimap.ariaLabel':'작은 지도','handle.ariaLabel':'연결점','node.a11yDescription.default':'선택하려면 Enter, 이동하려면 방향키, 지우려면 Delete를 누르세요.','node.a11yDescription.keyboardDisabled':'카드를 선택하려면 Enter를 누르세요.','edge.a11yDescription.default':'연결선을 선택하려면 Enter, 지우려면 Delete를 누르세요.'}}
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
              title="화면에 맞추기"
              onClick={() => flow.fitView({ padding: 0.22, duration: 300 })}
            >
              <Expand size={15} />
            </button>
            <span />
            <button
              title="작은 지도 켜기/끄기"
              onClick={() => setMinimap(!minimap)}
            >
              <Map size={16} />
            </button>
          </div>
          <span className="canvas-help">휠로 크기 조절 · 잡아서 이동</span>
        </div>
      </div>
      <div className="editor-footer">
        <span>
          <span className="status-dot" />
          {s.status === "running"
            ? "게임 진행 중"
            : s.status === "paused"
              ? "잠깐 멈춤"
              : s.status === "complete"
                ? "게임 종료"
                : "편집 모드"}
        </span>
        <span>
          카드 편집 도구 <span className="footer-version">12</span>
          <span className="thin-divider" />
          카드 배치 간격 20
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
            선택한 대상 바꾸기
          </span>
        </div>
        <div className="inspector-empty">
          <MousePointer2 size={26} />
          <h3>바꾸고 싶은 대상을 누르세요</h3>
          <p>
            위쪽 카드나 지도 위 대상을 누르면
            <br />
            이곳에서 이름과 위치를 바꿀 수 있어요.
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
          선택한 대상 바꾸기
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
            {groupNames[catalog[d.kind].category]}
          </span>
        </div>
        <span className="node-color-dot" />
      </div>
      <div className="inspector-tabs">
        <button
          className={tab === "properties" ? "active-tab" : ""}
          onClick={() => setTab("properties")}
        >
          설정
        </button>
        <button
          className={tab === "개 연결" ? "active-tab" : ""}
          onClick={() => setTab("개 연결")}
        >
          연결된 카드{" "}
          <span>
            {
              s.edges.filter(
                (e) => e.source === node.id || e.target === node.id,
              ).length
            }
          </span>
        </button>
      </div>
      {tab === "개 연결" ? (
        <div className="connection-list">
          <div className="group-label">연결된 카드</div>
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
          ) && <p>연결된 카드가 없어요.</p>}
        </div>
      ) : (
        <fieldset
          className="inspector-fields"
          disabled={s.status === "running" || s.status === "paused"}
        >
          {telemetry && (
            <div className="telemetry-box">
              <div className="group-label">
                지금 상태{" "}
                <span>
                  {telemetry.arrived
                    ? "도착했어요"
                    : telemetry.failed
                      ? "멈췄어요"
                      : ({ready:"준비됨",running:"이동 중",paused:"잠깐 멈춤",complete:"게임 끝"})[s.status]}
                </span>
              </div>
              <b>
                {telemetry.x.toFixed(1)}, {telemetry.y.toFixed(1)} u
              </b>
              <span>
                체력 {telemetry.hp.toFixed(0)} · 에너지{" "}
                {telemetry.battery.toFixed(1)}%
              </span>
              <progress max="100" value={telemetry.battery} />
            </div>
          )}
          <div className="form-section">
            <div className="group-label">
              기본 설정 <ChevronDown size={12} />
            </div>
            <label className="field">
              이름{" "}
              <input
                value={d.name}
                maxLength={50}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </label>
            <div className="field">
              종류{" "}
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
              지도 위 위치 <span>게임 거리 단위</span>
            </div>
            <div className="field-row">
              {numeric("가로 위치", "x", "거리", 100000)}
              {numeric("세로 위치", "y", "거리", 100000)}
            </div>
            <p className="field-hint">
              <Focus size={11} /> 게임 지도 기준 좌표
            </p>
          </div>
          <div className="form-section">
            <div className="group-label">
              능력과 범위 <ChevronDown size={12} />
            </div>
            {numeric("체력", "hp", "", 200)}
            {numeric("움직이는 빠르기", "speed", "거리/초", 100)}
            <label className="field battery-label">
              처음 에너지{" "}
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
            {numeric("주변을 알아차리는 거리", "radius", "거리")}
          </div>
          <div className="form-section description-section">
            <div className="group-label">설명</div>
            <label className="field">
              <textarea
                aria-label="설명"
                placeholder="이 대상에 대한 설명을 적어보세요."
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
          <Trash2 size={13} /> 선택한 대상 지우기
        </button>
      </div>
    </aside>
  );
}

function App() {
  const [modal, setModal] = useState<"ai" | null>(null);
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
    <div className={`app-shell ${useStore(s=>!!s.practice)?"practice-mode":""}`}>
      <Header onAI={() => setModal("ai")} onHelp={()=>useStore.getState().openPracticeIntro()} />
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
          TAC-FLOW · 가상 길찾기 게임
          <span className="thin-divider" />
          쉬운 안내 제공
        </span>
        <span>
          <span className="status-dot" />
          정상 작동 중
          <span className="thin-divider" />
          <Signal size={12} />
          이 브라우저에 저장됨
        </span>
      </footer>
      <DecisionModal />
      <ResultModal />
      {modal === "ai" && <GenerateModal close={() => setModal(null)} />}{" "}
      <PracticeGuide/>

    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
