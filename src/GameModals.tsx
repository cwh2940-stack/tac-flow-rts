import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ArrowRight, CircleHelp, Shield, Sparkles, X } from "lucide-react";
import { useStore } from "./store";
import { distance } from "./navigation";
import { AARReport } from "./RunTools";
import { timestamp } from "./simulation";
import { difficulties, generateMap, themes } from "./scenarios";
import type { MapRequest } from "./scenarios";

export function Dialog({
  children,
  title,
  close,
  className = "",
}: {
  children: ReactNode;
  title: string;
  close?: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = ref.current;
    element?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && close) {
        e.preventDefault();
        close();
      }
      if (e.key === "Tab" && element) {
        const controls = [
          ...element.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input,select,textarea,[tabindex="0"]',
          ),
        ];
        const first = controls[0],
          last = controls[controls.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === element)
        ) {
          e.preventDefault();
          last?.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last ||
            document.activeElement === element)
        ) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, []);
  return (
    <div className="modal-backdrop game-backdrop">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`game-dialog ${className}`}
      >
        {close && (
          <button
            className="icon-button dialog-close"
            title="닫기"
            onClick={close}
          >
            <X size={19} />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
const seconds = (n: number) =>
  Number.isFinite(n) ? `${Math.ceil(n)}초` : "이동 불가";

export function DecisionModal() {
  const s = useStore();
  const [showBasis, setShowBasis] = useState(false);
  if (!s.decision) return null;
  const d = s.drones[s.decision.unitId],
    unit = s.nodes.find((n) => n.id === s.decision!.unitId)!,
    zone = s.nodes.find((n) => n.id === s.decision!.zoneId)!,
    goal = s.nodes.find((n) => n.id === d.targetId)!;
  return (
    <Dialog title="AI 전략 어드바이저" className="advisor-dialog">
      <div className="dialog-kicker">
        <span className="status-dot" />
        LOCAL AI · BRANCH {s.decision.stage}/{s.decision.totalStages} · PLAYER
        DECISION
      </div>
      <div className="advisor-heading">
        <div className="ai-orb">
          <Sparkles size={23} />
        </div>
        <div>
          <h2>AI 전략 어드바이저</h2>
          <p>
            {unit.data.name}이 <b>{zone.data.name}</b>에 진입했습니다.
          </p>
        </div>
      </div>
      <div className="unit-stats">
        <div>
          <span>HP / 에너지</span>
          <b>
            {d.hp.toFixed(0)} <small>/ {d.battery.toFixed(1)}%</small>
          </b>
        </div>
        <div>
          <span>Goal까지 거리</span>
          <b>
            {distance(d, goal.data).toFixed(0)} <small>u</small>
          </b>
        </div>
        <div>
          <span>현재 위험도</span>
          <b className="danger-text">
            {d.hp < 35 || d.battery < 25 ? "HIGH" : "ELEVATED"}
          </b>
        </div>
        <div>
          <span>게임 시간</span>
          <b>{timestamp(s.elapsed)}</b>
        </div>
      </div>
      <div className="option-grid">
        {s.decision.options.map((o) => (
          <button
            key={o.id}
            data-option={o.id}
            disabled={!o.available}
            className={`strategy-option option-${o.id} ${o.recommended ? "recommended" : ""}`}
            onClick={() => s.choose(o.id)}
          >
            <div className="option-top">
              <span>OPTION {o.id}</span>
              {o.recommended && (
                <b>
                  <Sparkles size={11} />
                  AI 추천
                </b>
              )}
            </div>
            <h3>{o.title}</h3>
            <div className="option-subtitle">{o.subtitle}</div>
            <div className="option-success">
              <b>
                {o.success}
                <small>%</small>
              </b>
              <span>
                {o.strategy === "retreat"
                  ? "보호 복귀 생존율"
                  : "다음 구간 예상 성공률"}
              </span>
            </div>
            <dl>
              <div>
                <dt>예상 잔여 에너지</dt>
                <dd>{o.energy.toFixed(1)}%</dd>
              </div>
              <div>
                <dt>예상 소요 시간</dt>
                <dd>{seconds(o.seconds)}</dd>
              </div>
              <div>
                <dt>게임 속도 / 소모</dt>
                <dd>
                  ×{o.speedFactor} / {o.drain.toFixed(2)}%/s
                </dd>
              </div>
            </dl>
            <p>{o.reason}</p>
            {o.strategy === "retreat" && (
              <span className="retreat-note">
                미션 성공률 0% · 추가 HP 피해 없음
              </span>
            )}
            <span className="option-select">
              {o.available ? "이 전략으로 계속" : "경로 생성 불가"}
              <ArrowRight size={14} />
            </span>
          </button>
        ))}
      </div>
      <div className="model-note">
        <CircleHelp size={14} />
        <p>
          모든 분석은 로컬 수식의 게임 추정 점수입니다. 잔량·시간은 다음 분기
          또는 Goal까지의 예상이며, 후퇴 100%는 가상 보호 규칙입니다.
        </p>
      </div>
      <button
        className="basis-toggle"
        aria-expanded={showBasis}
        onClick={() => setShowBasis(!showBasis)}
      >
        {showBasis ? "계산 근거 닫기" : "계산 근거 보기"}
      </button>
      {showBasis && (
        <div className="calculation-basis">
          <p>
            <b>장비·감지·유닛 수:</b> 소모 배율 {d.gearDrain.toFixed(2)}, 장갑
            배율 {d.armorFactor.toFixed(2)}, 감지 반응{" "}
            {d.sensorFactor.toFixed(3)}, 팀 지원 {d.supportFactor.toFixed(3)}
          </p>
          <p>
            시간 = 다음 판단 경계까지 경로 거리 ÷ (설정 Speed × 선택 속도 배율)
            + 대기 시간
          </p>
          <p>
            소모 = (이동 시간 × 기본 소모 + 구역 노출 시간 × 0.30) × 장비 소모
            배율
          </p>
          <p>
            피해 = 구역 노출 시간 × (돌파 5, 그 외 6) × 장갑 × 감지 반응 × 팀
            지원
          </p>
          <p>
            성공 점수 = clamp(100 × 에너지 충족률 × HP 충족률 − 노출 피해 패널티
            − 낮은 잔량 패널티 + 감지 보너스, 0, 99). 보호 복귀는 100점 고정.
          </p>
          {s.decision.options.map((o) => (
            <div key={o.id}>
              <b>
                Option {o.id} → {o.toLabel}
              </b>
              <span>
                거리 {o.distance.toFixed(1)}u / 속도{" "}
                {o.effectiveSpeed.toFixed(1)}u/s / 노출{" "}
                {o.exposureSeconds.toFixed(2)}s / 소모 {o.cost.toFixed(2)}% /
                예상 HP 손실 {o.hpLoss.toFixed(2)} / 회복 {o.regen}%
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="dialog-bottom">
        <span>전략을 선택할 때까지 시간과 상태가 유지됩니다.</span>
        <button onClick={s.reset}>게임 초기화</button>
      </div>
    </Dialog>
  );
}

export function ResultModal() {
  const s = useStore();
  const record = s.history.find((r) => r.id === s.reviewId);
  if (!s.resultOpen || !record) return null;
  return <AARReport record={record} close={s.closeResult} />;
}
export function GenerateModal({ close }: { close: () => void }) {
  const s = useStore();
  const [request, setRequest] = useState<MapRequest>({ ...s.mapSettings });
  return (
    <Dialog title="AI 맵 생성기" close={close} className="generator-dialog">
      <div className="ai-orb">
        <Sparkles size={25} />
      </div>
      <div className="dialog-kicker">LOCAL AI · ZERO API · 3 BRANCHES</div>
      <h2>3단계 로컬 맵 생성</h2>
      <p>
        모든 맵은 접촉 → 방해 구역 → 최종 진입의 3단계 판단 지점을 가집니다.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          s.applyMap(generateMap(request));
          close();
        }}
      >
        <label className="field">
          맵 테마
          <select
            aria-label="맵 테마"
            value={request.theme}
            onChange={(e) =>
              setRequest({
                ...request,
                theme: e.target.value as MapRequest["theme"],
              })
            }
          >
            {Object.entries(themes).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          난이도
          <select
            aria-label="난이도"
            value={request.difficulty}
            onChange={(e) =>
              setRequest({
                ...request,
                difficulty: e.target.value as MapRequest["difficulty"],
              })
            }
          >
            {Object.entries(difficulties).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          로컬 규칙 설명 (선택)
          <textarea
            aria-label="로컬 맵 설명"
            value={request.prompt}
            maxLength={500}
            rows={3}
            placeholder="지원 키워드: 넓은, 장거리, 짧은, 작은 맵"
            onChange={(e) => setRequest({ ...request, prompt: e.target.value })}
          />
        </label>
        <div className="api-state">
          <span className="status-dot" />
          브라우저 로컬 생성 · 네트워크 요청 없음
        </div>
        <div className="model-note">
          <Shield size={14} />
          <p>
            유닛 조건은 유지하며 맵만 교체합니다. 진행을 계속하는 유닛은
            우회해도 다음 단계에 도달합니다. 후퇴·에너지/HP 소진은 조기 종료될
            수 있습니다.
          </p>
        </div>
        <button className="button ai-button generator-submit" type="submit">
          <Sparkles size={16} />
          로컬 맵 생성
        </button>
      </form>
    </Dialog>
  );
}
