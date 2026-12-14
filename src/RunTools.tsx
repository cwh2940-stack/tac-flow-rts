import { useRef, useState } from "react";
import {
  Download,
  History,
  Settings2,
  Upload,
  X,
  Sparkles,
  Flag,
} from "lucide-react";
import { Dialog } from "./GameModals";
import { useStore } from "./store";
import { equipment } from "./gameSettings";
import type { ForceConfig, Equipment } from "./gameSettings";
import type { RunRecord } from "./ai/review";
import { timestamp } from "./simulation";
const date = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    hour12: false,
  });
export function WorkspaceTools() {
  const s = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [modal, setModal] = useState<"forces" | "history" | null>(null);
  const [notice, setNotice] = useState("");
  const busy = s.status === "running" || s.status === "paused";
  function exportFile() {
    try {
      const url = URL.createObjectURL(
        new Blob([s.exportScenario()], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "TAC-FLOW-conditions.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("모든 노드·좌표·유닛 조건·맵 설정을 저장했습니다.");
    } catch (e) {
      setNotice((e as Error).message);
    }
  }
  async function importFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > 2_000_000)
        throw new Error("2MB 이하 JSON 파일을 선택하세요.");
      s.importScenario(await file.text());
      setNotice("시나리오와 유닛 조건을 복원했습니다. 실행 기록은 유지됩니다.");
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      if (input.current) input.current.value = "";
    }
  }
  return (
    <>
      <div className="workspace-tools">
        <div className="tools-group">
          <button
            className="tool-action"
            disabled={busy}
            onClick={() => setModal("forces")}
          >
            <Settings2 size={14} />
            유닛 설정
          </button>
          <span className="force-summary">
            {s.forces.count}대 · {equipment[s.forces.equipment].label} ·{" "}
            {s.forces.speed}u/s · E{s.forces.energy}%
          </span>
        </div>
        <div className="tools-group">
          <button
            className="tool-action"
            disabled={busy}
            onClick={() => setModal("history")}
          >
            <History size={14} />
            기록 보기 <span>{s.history.length}</span>
          </button>
          <button className="tool-action" onClick={exportFile}>
            <Download size={14} />
            JSON 저장
          </button>
          <button
            className="tool-action"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <Upload size={14} />
            JSON 불러오기
          </button>
          <input
            ref={input}
            type="file"
            accept=".json,application/json"
            aria-label="시나리오 JSON 파일"
            hidden
            onChange={(e) => void importFile(e.target.files?.[0])}
          />
        </div>
      </div>
      {notice && (
        <div className="tools-notice" role="status">
          {notice}
          <button title="알림 닫기" onClick={() => setNotice("")}>
            <X size={12} />
          </button>
        </div>
      )}
      {modal === "forces" && <ForceModal close={() => setModal(null)} />}{" "}
      {modal === "history" && <HistoryModal close={() => setModal(null)} />}
    </>
  );
}
export function ForceModal({ close }: { close: () => void }) {
  const s = useStore();
  const [draft, setDraft] = useState<ForceConfig>({ ...s.forces });
  const slider = (
    key: "count" | "speed" | "energy" | "sensorRange",
    label: string,
    min: number,
    max: number,
    unit: string,
  ) => (
    <label className="force-slider" key={key}>
      <span>
        {label}
        <b>
          {draft[key]} {unit}
        </b>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step="1"
        value={draft[key]}
        onChange={(e) => setDraft({ ...draft, [key]: Number(e.target.value) })}
      />
      <div>
        <small>{min}</small>
        <small>{max}</small>
      </div>
    </label>
  );
  return (
    <Dialog title="Blue 유닛 조건 설정" close={close} className="force-dialog">
      <div className="dialog-kicker">FORCE SETUP · LOCAL ENGINE</div>
      <h2>Blue 유닛 조건 설정</h2>
      <p>
        라운드 시작 전에 편성을 정합니다. 설정은 노드·이동·소모·예측 수식에 바로
        반영됩니다.
      </p>
      <div className="gear-grid">
        {(Object.keys(equipment) as Equipment[]).map((key) => (
          <button
            className={draft.equipment === key ? "selected-gear" : ""}
            key={key}
            onClick={() =>
              setDraft({
                ...draft,
                equipment: key,
                speed: equipment[key].speed,
              })
            }
          >
            <b>{equipment[key].label}</b>
            <span>{equipment[key].description}</span>
            <small>
              HP {equipment[key].hp} · 소모 ×{equipment[key].drain}
            </small>
          </button>
        ))}
      </div>
      {slider("count", "투입 유닛 수", 1, 5, "대")}
      {slider("speed", "이동 속도 Speed", 10, 60, "u/s")}
      {slider("energy", "최대 에너지 Energy", 40, 100, "%")}
      {slider("sensorRange", "감지 반경 Sensor Range", 20, 220, "u")}
      <div className="model-note">
        <Settings2 size={15} />
        <p>
          HP {equipment[draft.equipment].hp} · 기본 소모 배율{" "}
          {equipment[draft.equipment].drain}. 감지 반경의 8%만큼 일찍 이벤트를
          감지하고, 감지 수치와 유닛 수가 구역 피해 배율에도 반영됩니다. 라운드
          중에는 조건을 잠급니다.
        </p>
      </div>
      <div className="result-actions">
        <button className="button" onClick={close}>
          취소
        </button>
        <button
          className="button run-button"
          onClick={() => {
            s.configure(draft);
            close();
          }}
        >
          조건 적용
        </button>
      </div>
    </Dialog>
  );
}
export function AARReport({
  record,
  close,
}: {
  record: RunRecord;
  close: () => void;
}) {
  const s = useStore();
  return (
    <Dialog title="AI 사후강평" close={close} className="aar-dialog">
      <div className="dialog-kicker">AFTER-ACTION REVIEW · LOCAL RULES</div>
      <div className="aar-title">
        <div>
          <h2>AI 사후강평</h2>
          <p>
            {record.scenario} · {date(record.date)} KST
          </p>
        </div>
        <div className="grade-box">
          <b>{record.grade}</b>
          <span>{record.score} / 100</span>
        </div>
      </div>
      <div className="unit-stats">
        <div>
          <span>종합 작전 점수</span>
          <b>{record.score}</b>
        </div>
        <div>
          <span>소요 시간</span>
          <b>{timestamp(record.elapsed)}</b>
        </div>
        <div>
          <span>Goal 도달</span>
          <b>
            {record.units.filter((u) => u.outcome === "goal").length}/
            {record.units.length}
          </b>
        </div>
        <div>
          <span>선택 횟수</span>
          <b>{record.choices.length}회</b>
        </div>
      </div>
      <div className="aar-conditions">
        투입 {record.forces.count}대 ·{" "}
        {equipment[record.forces.equipment].label} · Speed {record.forces.speed}{" "}
        · Energy {record.forces.energy} · Sensor {record.forces.sensorRange}
      </div>
      <div className="result-units">
        {record.units.map((u) => (
          <div key={u.id}>
            <b>{u.name}</b>
            <span>
              {
                {
                  goal: "Goal 도달",
                  retreated: "보호 복귀",
                  depleted: "에너지 소진",
                  defeated: "HP 소진",
                  playing: "진행 중",
                }[u.outcome]
              }
            </span>
            <span>
              HP {u.hp.toFixed(1)}/{u.maxHp} · E {u.energy.toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
      <h3>단계별 타임라인 · 실제 구간 변화</h3>
      <div className="aar-timeline">
        {record.timeline.length ? (
          record.timeline.map((t, i) => (
            <div key={i}>
              <time>{timestamp(t.time)}</time>
              <div>
                <b>
                  {t.stage}단계 · {t.unitName} · {t.title}
                </b>
                <span>
                  {t.zoneName} 이후 다음 판단 또는 종료까지{" "}
                  {t.duration.toFixed(1)}초 · 에너지{" "}
                  {t.energyUsed >= 0 ? "소모" : "회복"}{" "}
                  {Math.abs(t.energyUsed).toFixed(1)}% · HP 변화{" "}
                  {(-t.hpLost).toFixed(1)}
                </span>
                <small>
                  당시 예상: {t.predictedSeconds.toFixed(1)}초 / 잔량{" "}
                  {t.predictedEnergy.toFixed(1)}%. 새 이벤트와 선택 변경으로
                  실측과 다를 수 있습니다.
                </small>
              </div>
            </div>
          ))
        ) : (
          <p>분기 선택 전에 라운드가 종료되었습니다.</p>
        )}
      </div>
      <div className="review-columns">
        <section>
          <h3>
            <Sparkles size={14} />
            잘한 점 · Strength
          </h3>
          {record.strengths.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </section>
        <section>
          <h3>
            <Flag size={14} />
            개선할 점 · Improvement
          </h3>
          {record.improvements.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </section>
      </div>
      <details className="score-basis">
        <summary>점수 계산 기준 보기</summary>
        <p>
          Goal 도달률 × 55 + 평균 에너지 보존율 × 20 + 평균 HP 보존율 × 15 +
          필수 단계 완료율 × 10. 전원 Goal 도달이 아니면 최대 69점. S ≥90, A
          ≥75, B ≥55, C &lt;55. 기록은 로컬 규칙으로 생성하며 최신 30개를
          보관합니다.
        </p>
      </details>
      <div className="result-actions">
        <button className="button" onClick={close}>
          닫기
        </button>
        {record.id === s.latestRecordId && s.status === "complete" && (
          <button className="button run-button" onClick={s.reset}>
            새 라운드 준비
          </button>
        )}
      </div>
    </Dialog>
  );
}
export function HistoryModal({ close }: { close: () => void }) {
  const s = useStore();
  const [selected, setSelected] = useState<string[]>([]);
  const records = s.history.filter((r) => selected.includes(r.id));
  return (
    <Dialog title="시뮬레이션 기록" close={close} className="history-dialog">
      <div className="dialog-kicker">LOCAL HISTORY · SAVED RUNS</div>
      <h2>시뮬레이션 기록</h2>
      <p>
        브라우저에 저장된 최근 {s.history.length}/30개 결과입니다. 두 실행을
        선택하면 차이를 비교합니다.
      </p>
      {s.history.length ? (
        <>
          <div className="history-table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>비교</th>
                  <th>일시 / 시나리오</th>
                  <th>투입 조건</th>
                  <th>점수</th>
                  <th>시간 / 평균 잔량</th>
                  <th>AAR</th>
                </tr>
              </thead>
              <tbody>
                {s.history.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`${r.scenario} ${r.id} 비교`}
                        checked={selected.includes(r.id)}
                        onChange={() =>
                          setSelected((current) =>
                            current.includes(r.id)
                              ? current.filter((id) => id !== r.id)
                              : [...current.slice(-1), r.id],
                          )
                        }
                      />
                    </td>
                    <td>
                      <b>{r.scenario}</b>
                      <small>{date(r.date)} KST</small>
                    </td>
                    <td>
                      {r.forces.count}대 · {equipment[r.forces.equipment].label}
                      <small>
                        S {r.forces.speed} / E {r.forces.energy} / R{" "}
                        {r.forces.sensorRange}
                      </small>
                    </td>
                    <td>
                      <b>
                        {r.score} · {r.grade}
                      </b>
                    </td>
                    <td>
                      {timestamp(r.elapsed)}
                      <small>
                        {(
                          r.units.reduce((sum, u) => sum + u.energy, 0) /
                          r.units.length
                        ).toFixed(1)}
                        %
                      </small>
                    </td>
                    <td>
                      <button
                        onClick={() => {
                          s.showResult(r.id);
                          close();
                        }}
                      >
                        상세
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {records.length === 2 && (
            <div className="history-comparison">
              <b>최근 선택된 두 기록의 차이</b>
              <span>
                점수 {records[0].score - records[1].score >= 0 ? "+" : ""}
                {records[0].score - records[1].score}점 · 시간{" "}
                {(records[0].elapsed - records[1].elapsed).toFixed(1)}초
              </span>
              <p>
                표시 순서상 위 기록 − 아래 기록입니다. 맵과 투입 조건이 다르면
                같은 조건의 실험으로 볼 수 없습니다.
              </p>
            </div>
          )}
        </>
      ) : (
        <div className="history-empty">
          <History size={28} />
          <h3>아직 저장된 실행이 없습니다.</h3>
          <p>라운드가 끝나면 점수·조건·선택 이력이 자동으로 저장됩니다.</p>
        </div>
      )}
      <div className="model-note">
        <History size={14} />
        <p>
          새 맵 생성·초기화·JSON 불러오기는 실행 기록을 지우지 않습니다.
          브라우저 데이터를 삭제하면 기록도 삭제됩니다. JSON 저장/불러오기는
          시나리오 조건을 복원하며 기록 목록은 현재 브라우저에 유지합니다.
        </p>
      </div>
    </Dialog>
  );
}
