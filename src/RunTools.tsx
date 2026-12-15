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
import {gradeNames} from "./language";
import {OnlineReview} from './OnlineAI';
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
      setNotice("내 게임판과 캐릭터 설정을 파일로 저장했어요.");
    } catch (e) {
      setNotice((e as Error).message);
    }
  }
  async function importFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > 2_000_000)
        throw new Error("2MB 이하의 설정 파일을 골라주세요.");
      s.importScenario(await file.text());
      setNotice("게임판과 캐릭터 설정을 불러왔어요. 지난 기록은 그대로예요.");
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
            className={`tool-action ${s.practice?.step==="setup"?"practice-target":""}`}
            data-practice-target="setup"
            disabled={busy|| (!!s.practice&&s.practice.step!=="setup")}
            onClick={() => setModal("forces")}
          >
            <Settings2 size={14} />
            내 캐릭터 정하기
          </button>
          <span className="force-summary">
            {s.forces.count}대 · {equipment[s.forces.equipment].label} ·{" "}
            빠르기 {s.forces.speed} · 에너지 {s.forces.energy}%
          </span>
        </div>
        <div className="tools-group">
          <button
            className="tool-action"
            disabled={busy||!!s.practice}
            onClick={() => setModal("history")}
          >
            <History size={14} />
            기록 보기 <span>{s.history.length}</span>
          </button>
          <button className="tool-action" disabled={!!s.practice} onClick={exportFile}>
            <Download size={14} />
            설정 파일 저장
          </button>
          <button
            className="tool-action"
            disabled={busy||!!s.practice}
            onClick={() => input.current?.click()}
          >
            <Upload size={14} />
            설정 파일 불러오기
          </button>
          <input
            ref={input}
            type="file"
            accept=".json,application/json"
            aria-label="설정 파일 선택"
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
        disabled={!!s.practice&&key==="count"}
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
    <Dialog title="내 캐릭터 정하기" close={close} className="force-dialog">
      <div className="dialog-kicker">캐릭터의 수와 능력을 정해요</div>
      <h2>내 캐릭터 정하기</h2>{s.practice&&<div className="practice-inline-hint">첫 연습은 캐릭터 한 개로 해요. 기본값을 살펴본 뒤 아래 ‘이대로 정하기’를 누르세요.</div>}
      <p>
        이번 판에서 움직일 캐릭터를 정해요. 처음에는 기본값 그대로 시작해도 괜찮아요.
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
              체력 {equipment[key].hp} · 소모 ×{equipment[key].drain}
            </small>
          </button>
        ))}
      </div>
      {slider("count", "움직일 캐릭터 수", 1, 5, "대")}
      {slider("speed", "움직이는 빠르기", 10, 60, "거리/초")}
      {slider("energy", "에너지 (움직일 힘)", 40, 100, "%")}
      {slider("sensorRange", "주변을 알아차리는 거리", 20, 220, "거리")}
      <div className="model-note">
        <Settings2 size={15} />
        <p>
          이 캐릭터의 처음 체력은 {equipment[draft.equipment].hp}이에요. 빠르기가 높으면 빨리 움직이고, 에너지가 많으면 오래 움직여요. 주변을 알아차리는 거리가 크면 선택 지점을 더 일찍 발견해요. 시작한 뒤에는 설정을 잠깐 잠가요.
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
          이대로 정하기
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
    <Dialog title="한 판 결과 보기" close={close} className="aar-dialog">
      <div className="dialog-kicker">어떻게 플레이했는지 함께 살펴봐요</div>
      <div className="aar-title">
        <div>
          <h2>{s.practice?"연습을 마쳤어요!":"한 판 결과 보기"}</h2>
          <p>
            {record.scenario} · {date(record.date)} 한국시간
          </p>
        </div>
        <div className="grade-box">
          <b>{gradeNames[record.grade]}</b>
          <span>{record.score} / 100</span>
        </div>
      </div>
      <div className="unit-stats">
        <div>
          <span>이번 판 점수</span>
          <b>{record.score}</b>
        </div>
        <div>
          <span>걸린 시간</span>
          <b>{timestamp(record.elapsed)}</b>
        </div>
        <div>
          <span>도착한 캐릭터</span>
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
        캐릭터 {record.forces.count}개 ·{" "}
        {equipment[record.forces.equipment].label} · 빠르기 {record.forces.speed}{" "}
        · 에너지 {record.forces.energy} · 감지 거리 {record.forces.sensorRange}
      </div>
      <div className="result-units">
        {record.units.map((u) => (
          <div key={u.id}>
            <b>{u.name}</b>
            <span>
              {
                {
                  goal: "도착한 캐릭터",
                  retreated: "출발점으로 돌아옴",
                  depleted: "에너지가 다 떨어짐",
                  defeated: "체력이 다 떨어짐",
                  playing: "진행 중",
                }[u.outcome]
              }
            </span>
            <span>
              체력 {u.hp.toFixed(1)}/{u.maxHp} · 에너지 {u.energy.toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
      <h3>내가 고른 방법과 그 뒤에 생긴 일</h3>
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
                  {t.zoneName} 이후 다음 선택이나 게임 끝까지{" "}
                  {t.duration.toFixed(1)}초 · 에너지{" "}
                  {t.energyUsed >= 0 ? "소모" : "회복"}{" "}
                  {Math.abs(t.energyUsed).toFixed(1)}% · 체력 변화{" "}
                  {(-t.hpLost).toFixed(1)}
                </span>
                <small>
                  당시 예상: {t.predictedSeconds.toFixed(1)}초 / 남은 양{" "}
                  {t.predictedEnergy.toFixed(1)}%. 새 이벤트와 선택 변경으로
                  실제 결과와 다를 수 있습니다.
                </small>
              </div>
            </div>
          ))
        ) : (
          <p>길을 고르기 전에 게임이 끝났어요.</p>
        )}
      </div>
      <div className="review-columns">
        <section>
          <h3>
            <Sparkles size={14} />
            잘한 점
          </h3>
          {record.strengths.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </section>
        <section>
          <h3>
            <Flag size={14} />
            다음에 해볼 것
          </h3>
          {record.improvements.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </section>
      </div>
      {!s.practice&&<OnlineReview record={record}/>}
      <details className="score-basis">
        <summary>점수 계산 기준 보기</summary>
        <p>
          도착한 캐릭터 비율 × 55 + 남은 에너지 비율 × 20 + 남은 체력 비율 × 15 + 마친 선택 지점 비율 × 10이에요. 모두 도착하지 못하면 최대 69점이에요. 90점부터 ‘아주 잘했어요’, 75점부터 ‘잘했어요’, 55점부터 ‘괜찮아요’로 표시해요. 최근 30판을 보관해요.
        </p>
      </details>
      <div className="result-actions">
        <button className="button" onClick={close}>
          닫기
        </button>
        {s.practice&&<button className="button run-button" onClick={s.exitPractice}>연습 마치고 돌아가기</button>}
        {!s.practice && record.id === s.latestRecordId && s.status === "complete" && (
          <button className="button run-button" onClick={s.reset}>
            한 판 더 준비하기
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
    <Dialog title="지난 게임 기록" close={close} className="history-dialog">
      <div className="dialog-kicker">이 브라우저에 저장된 지난 결과</div>
      <h2>지난 게임 기록</h2>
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
                  <th>언제 / 어떤 게임판</th>
                  <th>캐릭터 설정</th>
                  <th>점수</th>
                  <th>시간 / 평균 남은 양</th>
                  <th>결과</th>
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
                      <small>{date(r.date)} 한국시간</small>
                    </td>
                    <td>
                      {r.forces.count}대 · {equipment[r.forces.equipment].label}
                      <small>
                        빠르기 {r.forces.speed} / 에너지 {r.forces.energy} / 감지{" "}
                        {r.forces.sensorRange}
                      </small>
                    </td>
                    <td>
                      <b>
                        {r.score} · {gradeNames[r.grade]}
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
                        자세히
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
                표시 순서상 위 기록 − 아래 기록입니다. 맵과 캐릭터 설정이 다르면
                같은 조건의 실험으로 볼 수 없습니다.
              </p>
            </div>
          )}
        </>
      ) : (
        <div className="history-empty">
          <History size={28} />
          <h3>아직 끝낸 게임이 없어요.</h3>
          <p>한 판을 끝내면 점수와 선택한 내용이 여기에 자동으로 남아요.</p>
        </div>
      )}
      <div className="model-note">
        <History size={14} />
        <p>
          새 맵 생성·초기화·설정 파일 불러오기는 실행 기록을 지우지 않습니다.
          브라우저 데이터를 삭제하면 기록도 삭제됩니다. 설정 파일 저장/불러오기는
          시나리오 조건을 복원하며 기록 목록은 현재 브라우저에 유지합니다.
        </p>
      </div>
    </Dialog>
  );
}
