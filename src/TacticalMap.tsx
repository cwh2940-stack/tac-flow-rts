import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import {
  Activity,
  Battery,
  CloudLightning,
  Crosshair,
  Expand,
  Flag,
  LocateFixed,
  Map,
  Minus,
  Navigation,
  Plus,
  Radio,
  Swords,
} from "lucide-react";
import { catalog, useStore } from "./store";
import type { Kind, TacticalNode } from "./store";
import type { Drones } from "./simulation";
import { timestamp } from "./simulation";

type Camera = { x: number; y: number; span: number };
type Size = { width: number; height: number };
const colors: Record<string, string> = {
  green: "#10b981",
  red: "#ef626b",
  cyan: "#32c7d7",
  amber: "#dba64b",
};
const mapIcons = {
  ally: Navigation,
  enemy: Navigation,
  target: Crosshair,
  jamming: Radio,
  weather: CloudLightning,
  ambush: Swords,
  start: Flag,
  success: Flag,
  fail: Flag,
  checkpoint: Flag,
};
const visibleKinds: Kind[] = [
  "start",
  "ally",
  "enemy",
  "target",
  "jamming",
  "weather",
  "ambush",
  "checkpoint",
];
function fitCamera(nodes: TacticalNode[], drones: Drones, size: Size): Camera {
  const bounds = nodes
    .filter((n) => visibleKinds.includes(n.data.kind))
    .map((n) => {
      const p = drones[n.id] ?? n.data;
      const radius = n.data.kind === "start" ? 25 : n.data.radius;
      return {
        left: p.x - radius,
        right: p.x + radius,
        bottom: p.y - radius,
        top: p.y + radius,
      };
    });
  if (!bounds.length) return { x: 0, y: 0, span: 1600 };
  const left = Math.min(...bounds.map((b) => b.left)),
    right = Math.max(...bounds.map((b) => b.right));
  const bottom = Math.min(...bounds.map((b) => b.bottom)),
    top = Math.max(...bounds.map((b) => b.top));
  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    span: Math.max(
      300,
      (right - left) * 1.25,
      (((top - bottom) * size.width) / Math.max(1, size.height)) * 1.35,
    ),
  };
}
function gridStep(span: number) {
  const raw = span / 9;
  const base = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((n) => n * base).find((n) => n >= raw) ?? base * 10;
}

export function TacticalMap() {
  const s = useStore();
  const container = useRef<HTMLDivElement>(null);
  const logContainer = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ width: 800, height: 260 });
  const [camera, setCamera] = useState<Camera | null>(null);
  const [expandedLogs, setExpandedLogs] = useState(false);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ x: number; y: number; camera: Camera } | null>(null);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const next = {
        width: Math.max(1, entry.contentRect.width),
        height: Math.max(1, entry.contentRect.height),
      };
      setSize(next);
      setCamera(
        (current) =>
          current ??
          fitCamera(
            useStore.getState().nodes,
            useStore.getState().drones,
            next,
          ),
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const element = logContainer.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [s.logs]);
  useEffect(()=>{setCamera(fitCamera(s.nodes,{},size));},[s.scenario,!!s.practice,size.width,size.height]);
  const view = camera ?? fitCamera(s.nodes, s.drones, size);
  const scale = size.width / view.span;
  const project = (x: number, y: number) => ({
    x: size.width / 2 + (x - view.x) * scale,
    y: size.height / 2 - (y - view.y) * scale,
  });
  const step = gridStep(view.span);
  const minX = view.x - view.span / 2,
    maxX = view.x + view.span / 2;
  const minY = view.y - size.height / (2 * scale),
    maxY = view.y + size.height / (2 * scale);
  const xs = Array.from(
    { length: Math.min(100, Math.ceil((maxX - minX) / step) + 1) },
    (_, i) => (Math.ceil(minX / step) + i) * step,
  );
  const ys = Array.from(
    { length: Math.min(100, Math.ceil((maxY - minY) / step) + 1) },
    (_, i) => (Math.ceil(minY / step) + i) * step,
  );
  const mapNodes = s.nodes.filter((n) => visibleKinds.includes(n.data.kind));
  const offscreen = mapNodes.filter((n) => {
    const p = s.drones[n.id] ?? n.data;
    return p.x < minX || p.x > maxX || p.y < minY || p.y > maxY;
  }).length;
  const zoom = (factor: number) =>
    setCamera((c) => ({
      ...(c ?? view),
      span: Math.max(100, Math.min(1000000, (c ?? view).span * factor)),
    }));
  function move(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left,
      py = e.clientY - rect.top;
    setPointer({
      x: view.x + (px - size.width / 2) / scale,
      y: view.y - (py - size.height / 2) / scale,
    });
    if (drag.current) {
      const d = drag.current;
      setCamera({
        ...d.camera,
        x: d.camera.x - (e.clientX - d.x) / scale,
        y: d.camera.y + (e.clientY - d.y) / scale,
      });
    }
  }
  const hasRunning = Object.keys(s.drones).length > 0;
  const batteries = Object.values(s.drones).map((d) => d.battery);
  const average = batteries.length
    ? batteries.reduce((a, b) => a + b, 0) / batteries.length
    : 0;
  return (
    <section className="map-panel live-map-panel">
      <div className="section-bar">
        <div className="section-title">
          <Map size={15} />
          <b>캐릭터가 움직이는 지도</b>
          <span className="outline-tag live-map-tag">지금 움직임</span>
        </div>
        <div className="tactical-map-status">
          <span
            className={`status-dot ${s.status === "running" ? "pulsing" : ""}`}
          />
          {s.status === "running"
            ? "움직이는 중"
            : s.status === "paused"
              ? "잠깐 멈춤"
              : s.status === "complete"
                ? "한 판 끝"
                : "시작 전"}
          <span className="thin-divider" />
          {timestamp(s.elapsed)}
        </div>
      </div>
      <div className="tactical-canvas" ref={container}>
        <svg
          className="tactical-svg"
          data-testid="tactical-map"
          viewBox={`0 0 ${size.width} ${size.height}`}
          role="img"
          aria-label="캐릭터가 움직이는 지도"
          onPointerMove={move}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, camera: view };
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onPointerLeave={() => {
            if (!drag.current) setPointer(null);
          }}
        >
          <defs>
            <radialGradient id="map-glow">
              <stop stopColor="#12352e" stopOpacity=".35" />
              <stop offset="1" stopColor="#0b141c" stopOpacity="0" />
            </radialGradient>
            <pattern
              id="radar-subgrid"
              width={(step * scale) / 5}
              height={(step * scale) / 5}
              patternUnits="userSpaceOnUse"
              x={project(0, 0).x}
              y={project(0, 0).y}
            >
              <path
                d={`M ${(step * scale) / 5} 0 H 0 V ${(step * scale) / 5}`}
                fill="none"
                stroke="#203b3b"
                strokeWidth=".35"
              />
            </pattern>
          </defs>
          <rect width={size.width} height={size.height} fill="#0b141c" />
          <rect width={size.width} height={size.height} fill="url(#map-glow)" />
          <g
            className="terrain-contours"
            transform={`translate(${project(300, 150).x} ${project(300, 150).y}) scale(${scale})`}
          >
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <path
                key={i}
                d="M -450 -160 C -330 -410 -100 -200 80 -330 S 410 -220 500 -50 S 220 140 140 260 S -160 320 -260 170 S -580 80 -450 -160 Z"
                transform={`scale(${0.4 + i * 0.26}) rotate(${i * 3})`}
                fill="none"
                stroke="#4b6750"
                strokeOpacity=".24"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {[0, 1, 2, 3].map((i) => (
              <ellipse
                key={i}
                cx="900"
                cy="-500"
                rx={90 + i * 70}
                ry={60 + i * 45}
                transform="rotate(-20 900 -500)"
                fill="none"
                stroke="#4b6750"
                strokeOpacity=".19"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
          <rect
            width={size.width}
            height={size.height}
            fill="url(#radar-subgrid)"
          />
          <g className="radar-grid">
            {xs.map((x) => {
              const p = project(x, 0);
              return (
                <g key={`x${x}`}>
                  <line
                    x1={p.x}
                    y1="0"
                    x2={p.x}
                    y2={size.height}
                    stroke={x === 0 ? "#527d76" : "#28413e"}
                    strokeWidth={x === 0 ? 1 : 0.6}
                  />
                  <text x={p.x + 4} y={size.height - 8}>
                    {x}
                  </text>
                </g>
              );
            })}
            {ys.map((y) => {
              const p = project(0, y);
              return (
                <g key={`y${y}`}>
                  <line
                    x1="0"
                    y1={p.y}
                    x2={size.width}
                    y2={p.y}
                    stroke={y === 0 ? "#527d76" : "#28413e"}
                    strokeWidth={y === 0 ? 1 : 0.6}
                  />
                  <text x="7" y={p.y - 5}>
                    {y}
                  </text>
                </g>
              );
            })}
          </g>
          <g className="radar-rings">
            {[1, 2, 3].map((i) => (
              <circle
                key={i}
                cx={project(0, 0).x}
                cy={project(0, 0).y}
                r={step * scale * i}
                fill="none"
                stroke="#527b6925"
                strokeDasharray="3 7"
              />
            ))}
          </g>
          {mapNodes
            .filter((n) => n.data.kind !== "start")
            .map((n) => {
              const p = project(
                (s.drones[n.id] ?? n.data).x,
                (s.drones[n.id] ?? n.data).y,
              );
              const color = colors[catalog[n.data.kind].color];
              return (
                <circle
                  key={`range-${n.id}`}
                  data-range={n.id}
                  cx={p.x}
                  cy={p.y}
                  r={n.data.radius * scale}
                  fill={color}
                  fillOpacity={
                    n.data.kind === "jamming" ||
                    n.data.kind === "weather" ||
                    n.data.kind === "ambush" ||
                    n.data.kind === "enemy"
                      ? 0.065
                      : 0.025
                  }
                  stroke={color}
                  strokeOpacity={s.selectedId === n.id ? 0.65 : 0.3}
                  strokeWidth="1"
                  strokeDasharray="4 5"
                  pointerEvents="none"
                />
              );
            })}
          {Object.entries(s.drones).map(([id, d]) => (
            <g key={`trail-${id}`}>
              <polyline
                data-trail={id}
                points={d.trail
                  .map((p) => {
                    const pixel = project(p.x, p.y);
                    return `${pixel.x},${pixel.y}`;
                  })
                  .join(" ")}
                fill="none"
                stroke="#10b981"
                strokeWidth="1.5"
                strokeDasharray="3 5"
                opacity=".85"
              />
              {(() => {
                if (d.arrived || d.failed || !d.route.length) return null;
                const points = [{ x: d.x, y: d.y }, ...d.route]
                  .map((p) => {
                    const q = project(p.x, p.y);
                    return `${q.x},${q.y}`;
                  })
                  .join(" ");
                return (
                  <polyline
                    data-planned-route={id}
                    points={points}
                    fill="none"
                    stroke={d.strategy === "retreat" ? "#e3ad59" : "#32c7d7"}
                    strokeOpacity=".7"
                    strokeWidth="1.5"
                    strokeDasharray="6 6"
                  />
                );
              })()}
            </g>
          ))}
          {mapNodes.map((n) => {
            const d = s.drones[n.id];
            const world = d ?? n.data;
            const p = project(world.x, world.y);
            const Icon = mapIcons[n.data.kind];
            const color = colors[catalog[n.data.kind].color];
            return (
              <g
                key={n.id}
                data-map-node={n.id}
                data-world-x={world.x}
                data-world-y={world.y}
                transform={`translate(${p.x} ${p.y})`}
                className="map-node-marker"
                role="button"
                tabIndex={0}
                aria-label={`${n.data.name} 지도 위 대상`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    s.select(n.id);
                  }
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => s.select(n.id)}
              >
                <title>
                  {n.data.name} · ({world.x.toFixed(1)}, {world.y.toFixed(1)}) 거리
                  · 반지름 {n.data.radius}
                  {d ? ` · 에너지 ${d.battery.toFixed(1)}%` : ""}
                </title>
                <circle
                  r={s.selectedId === n.id ? 16 : 13}
                  fill="#0b171e"
                  fillOpacity=".92"
                  stroke={color}
                  strokeWidth={s.selectedId === n.id ? 1.8 : 1}
                />
                <g
                  transform={
                    n.data.kind === "ally" && d
                      ? `rotate(${45 - d.heading})`
                      : undefined
                  }
                >
                  <Icon x={-7} y={-7} width={14} height={14} color={color} />
                </g>
                <text x={s.practice&&size.width<600?0:20} y={s.practice&&size.width<600?(-34-(n.data.stage??0)%2*27):-2} textAnchor={s.practice&&size.width<600?"middle":"start"} className="map-node-label" fill={color}>
                  {s.practice&&size.width<600?(n.data.kind==="ally"?"내 캐릭터":n.data.stage?`${n.data.stage}번째 선택`:n.data.name):n.data.name}
                </text>
                <text x="20" y="11" className={`map-node-detail ${s.practice&&size.width<600?"practice-mobile-detail":""}`}>
                  {d
                    ? `체력 ${d.hp.toFixed(0)} · ${d.battery.toFixed(1)}% · ${d.arrived ? "도착" : d.failed ? "중단" : `빠르기 ${n.data.speed}`}`
                    : `${world.x.toFixed(0)}, ${world.y.toFixed(0)} 거리`}
                </text>
              </g>
            );
          })}
          <text x={size.width - 48} y={size.height - 9} className="axis-label">
            가로 →
          </text>
          <text x="8" y="15" className="axis-label">
            세로 ↑
          </text>
        </svg>
        <div className="map-top-hud">
          <span>
            게임 속 지도 <i /> 가상의 거리 단위
          </span>
          <span>
            <Navigation size={11} />북쪽
          </span>
        </div>
        <div className="map-bottom-hud">
          <div className="map-navigation">
            <button title="지도 확대" onClick={() => zoom(0.75)}>
              <Plus size={14} />
            </button>
            <button title="지도 축소" onClick={() => zoom(1.3333)}>
              <Minus size={14} />
            </button>
            <button
              title="지도 전체 보기"
              onClick={() => setCamera(fitCamera(s.nodes, s.drones, size))}
            >
              <Expand size={14} />
            </button>
          </div>
          {offscreen > 0 && (
            <button
              className="offscreen-button"
              onClick={() => setCamera(fitCamera(s.nodes, s.drones, size))}
            >
              {offscreen}개 화면 밖 · 전체 보기
            </button>
          )}
          <span className="map-live-scale">
            <i style={{ width: step * scale }} />
            {step} 거리
          </span>
        </div>
        {!mapNodes.length && (
          <div className="map-no-nodes">
            캐릭터나 선택 지점을 지도에 추가해 보세요.
          </div>
        )}
      </div>
      <div className="map-footer live-map-footer">
        <span>
          <LocateFixed size={11} />
          {pointer
            ? `가로 ${pointer.x.toFixed(1)} / 세로 ${pointer.y.toFixed(1)}`
            : "가상의 게임 거리"}
          <span className="thin-divider" />
          {mapNodes.length} 개 대상
        </span>
        <span>
          <Battery size={12} />
          {hasRunning ? `${average.toFixed(1)}% 평균 에너지` : "준비됐어요"}
          <span className="thin-divider" />
          {hasRunning
            ? `${Object.values(s.drones).filter((d) => d.arrived).length}/${Object.keys(s.drones).length} 도착`
            : "마우스로 잡아서 지도 이동"}
        </span>
      </div>
      <div className={`operation-log ${expandedLogs ? "expanded" : ""}`}>
        <button
          className="operation-log-heading"
          onClick={() => setExpandedLogs(!expandedLogs)}
          aria-expanded={expandedLogs}
        >
          <span>
            <Activity size={12} />
            무슨 일이 있었나요?<span className="count">{s.logs.length}</span>
          </span>
          <span>
            {expandedLogs ? "접기" : "펼치기"}
            <Plus size={11} />
          </span>
        </button>
        <div
          className="operation-log-lines"
          ref={logContainer}
          role="log"
          aria-label="시간별 진행 기록"
          aria-live="polite"
        >
          {s.logs.map((log, i) => {
            const match = log.match(/^\[([^\]]+)\]\s*(.*)$/);
            return (
              <div key={`${i}-${log}`}>
                <time>{match?.[1] ?? "00:00:00"}</time>
                <span
                  className={
                    /경고|소진|불가/.test(log)
                      ? "log-warning"
                      : /도착|종료/.test(log)
                        ? "green-text"
                        : ""
                  }
                >
                  {match?.[2] ?? log}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
