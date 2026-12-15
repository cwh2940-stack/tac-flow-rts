import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { CircleHelp, Shield, Sparkles, X } from "lucide-react";
import { useStore } from "./store";
import { distance } from "./navigation";
import {PracticeDecisionTip} from "./PracticeGuide";
import { AARReport } from "./RunTools";
import { timestamp } from "./simulation";
import { difficulties, themes } from "./scenarios";
import type { MapRequest } from "./scenarios";
import {createMap} from './ai/openaiClient';
import {useAIConnection,AIConnectionNote} from './OnlineAI';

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
      if (element !== [...document.querySelectorAll('[role="dialog"]')].at(-1)) return;
      if (e.key === "Escape" && close) {
        e.preventDefault();
        close();
      }
      if (e.key === "Tab" && element) {
        const controls = [
          ...element.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]',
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
    <div className={`modal-backdrop game-backdrop ${className.includes("practice-intro-dialog")?"practice-modal-layer":""}`}>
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
    <Dialog title="이동 방법 고르기" className="advisor-dialog">
      <div className="dialog-kicker">
        <span className="status-dot" />
        선택 {s.decision.stage}/{s.decision.totalStages} · 방법을 고를 때까지 잠깐 멈춰요
      </div>
      <div className="advisor-heading">
        <div className="ai-orb">
          <Sparkles size={23} />
        </div>
        <div>
          <h2>이동 방법 고르기</h2>
          <p>
            {unit.data.name}이 <b>{zone.data.name}</b>에 진입했습니다.
          </p>
        </div>
      </div>
      <PracticeDecisionTip/>
      <div className="unit-stats">
        <div>
          <span>체력 / 에너지</span>
          <b>
            {d.hp.toFixed(0)} <small>/ {d.battery.toFixed(1)}%</small>
          </b>
        </div>
        <div>
          <span>도착점까지 남은 거리</span>
          <b>
            {distance(d, goal.data).toFixed(0)} <small>거리</small>
          </b>
        </div>
        <div>
          <span>지금 상태</span>
          <b className="danger-text">
            {d.hp < 35 || d.battery < 25 ? "조심해야 해요" : "선택할 시간이에요"}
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
              <span>방법 {{A:1,B:2,C:3}[o.id]}</span>
              {o.recommended && (
                <b>
                  <Sparkles size={11} />
                  추천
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
                  ? "안전하게 돌아오는 정도"
                  : "다음 지점까지 갈 수 있는 정도"}
              </span>
            </div>
            <dl>
              <div>
                <dt>도착 후 남을 에너지</dt>
                <dd>{o.energy.toFixed(1)}%</dd>
              </div>
              <div>
                <dt>다음 지점까지 걸릴 시간</dt>
                <dd>{seconds(o.seconds)}</dd>
              </div>
              <div>
                <dt>빠르기 / 쓰는 에너지</dt>
                <dd>
                  ×{o.speedFactor} / {o.drain.toFixed(2)}%/초
                </dd>
              </div>
            </dl>
            <p>{o.reason}</p>
            {o.strategy === "retreat" && (
              <span className="retreat-note">
                도착점에는 가지 않아요 · 체력은 그대로
              </span>
            )}
            <span className="option-select">
              {o.available ? "이 방법으로 갈게요" : "지금은 이 길로 갈 수 없어요"}

            </span>
          </button>
        ))}
      </div>
      <div className="model-note">
        <CircleHelp size={14} />
        <p>
          숫자는 게임 규칙으로 계산한 예상값이에요. 다음 선택 지점이나 도착점까지를 기준으로 해요. 돌아오기는 게임 규칙에 따라 안전하게 보호돼요.
        </p>
      </div>
      <button
        className="basis-toggle"
        aria-expanded={showBasis}
        onClick={() => setShowBasis(!showBasis)}
      >
        {showBasis ? "설명 접기" : "숫자가 나온 이유 보기"}
      </button>
      {showBasis && (
        <div className="calculation-basis">
          <p>
            <b>캐릭터 종류·감지 거리·개수:</b> 소모 배율 {d.gearDrain.toFixed(2)}, 보호
            배율 {d.armorFactor.toFixed(2)}, 감지 반응{" "}
            {d.sensorFactor.toFixed(3)}, 팀 지원 {d.supportFactor.toFixed(3)}
          </p>
          <p>
            시간 = 다음 판단 경계까지 경로 거리 ÷ (설정한 빠르기 × 선택 속도 배율)
            + 대기 시간
          </p>
          <p>
            소모 = (이동 시간 × 기본 소모 + 구역 노출 시간 × 0.30) × 장비 소모
            배율
          </p>
          <p>
            피해 = 구역 노출 시간 × (돌파 5, 그 외 6) × 보호 × 감지 반응 × 팀
            지원
          </p>
          <p>
            성공 점수 = 0~99 사이로 제한(100 × 에너지 충족률 × 체력 충족률 − 노출 피해 패널티
            − 낮은 잔량 패널티 + 감지 보너스, 0, 99). 보호 복귀는 100점 고정.
          </p>
          {s.decision.options.map((o) => (
            <div key={o.id}>
              <b>
                방법 {{A:1,B:2,C:3}[o.id]} · {o.toLabel}
              </b>
              <span>
                거리 {o.distance.toFixed(1)}거리 / 속도{" "}
                {o.effectiveSpeed.toFixed(1)}거리/초 / 노출{" "}
                {o.exposureSeconds.toFixed(2)}초 / 소모 {o.cost.toFixed(2)}% /
                예상 체력 감소 {o.hpLoss.toFixed(2)} / 회복 {o.regen}%
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="dialog-bottom">
        <span>카드 하나를 누를 때까지 캐릭터는 기다려요.</span>
        <div><button onClick={s.openPracticeIntro}>초보자 연습</button><button onClick={s.reset}>처음부터 다시 하기</button></div>
      </div>
    </Dialog>
  );
}

export function ResultModal() {
  const s = useStore();
  const record = s.practice?s.practiceReport:s.history.find((r) => r.id === s.reviewId);
  if (!s.resultOpen || !record) return null;
  return <AARReport record={record} close={s.closeResult} />;
}
export function GenerateModal({ close }: { close: () => void }) {
  const s = useStore();
  const {status}=useAIConnection();
  const [online,setOnline]=useState(false),[busy,setBusy]=useState(false);
  const pending=useRef(false);
  const [request, setRequest] = useState<MapRequest>({ ...s.mapSettings });
  return (
    <Dialog title="새 게임판 만들기" close={busy?undefined:close} className="generator-dialog">
      <div className="ai-orb">
        <Sparkles size={25} />
      </div>
      <div className="dialog-kicker">무료 만들기 · 선택하면 유료 AI 사용</div>
      <h2>{s.practice?"초보자 연습 지도 만들기":"새 게임판 만들기"}</h2>
      <p>
        각 게임판에는 길을 고르는 지점이 세 번 나와요.
      </p>
      <form
        onSubmit={async(e) => {
          e.preventDefault();
          if(pending.current)return;
          pending.current=true;setBusy(true);
          try{const map=await createMap(request,!s.practice&&online);s.applyMap(map);close();}finally{pending.current=false;setBusy(false);}
        }}
      >
        <label className="field">
          어떤 장소에서 할까요?
          <select
            disabled={!!s.practice||busy}
            aria-label="어떤 장소에서 할까요?"
            value={s.practice?"coast":request.theme}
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
          얼마나 어렵게 할까요?
          <select
            disabled={!!s.practice||busy}
            aria-label="얼마나 어렵게 할까요?"
            value={s.practice?"easy":request.difficulty}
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
          원하는 지도가 있나요? (선택)
          <textarea
            disabled={!!s.practice||busy}
            aria-label="원하는 지도 설명"
            value={request.prompt}
            maxLength={500}
            rows={3}
            placeholder="지원 키워드: 넓은, 장거리, 짧은, 작은 맵"
            onChange={(e) => setRequest({ ...request, prompt: e.target.value })}
          />
        </label>
        <div className="api-state">
          <span className="status-dot" />
          {s.practice?'초보자 연습은 항상 무료예요.':'기본은 무료예요. 유료 AI는 아래에서 직접 선택하세요.'}
        </div>
        {!s.practice&&<div className="online-ai-choice"><AIConnectionNote status={status}/><label><input type="checkbox" checked={online} disabled={busy||!status?.configured||status.used>=status.limit} onChange={e=>setOnline(e.target.checked)}/>이번 게임판은 유료 AI로 만들기 (요청 1회)</label><p>선택한 장소·난이도·설명을 OpenAI에 보내요. 오류가 나면 무료 게임판으로 이어지며, 유료 요청을 자동 재시도하지 않아요.</p></div>}
        <div className="model-note">
          <Shield size={14} />
          <p>
            캐릭터 설정은 그대로 두고 게임판만 바꿔요. 길을 세 번 골라 도착점까지 가보세요. 돌아가거나 체력·에너지가 다 떨어지면 먼저 끝나요.
          </p>
        </div>
        <button className="button ai-button generator-submit" type="submit" disabled={busy}>
          <Sparkles size={16} />
          {busy?'게임판을 만들고 있어요…':s.practice?"연습 지도 만들기":online?'유료 AI로 만들기 (1회)':'무료로 이 게임판 만들기'}
        </button>
      </form>
    </Dialog>
  );
}
