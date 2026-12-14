# 구조와 데이터 흐름

## 실행 흐름

유닛 설정/로컬 맵 생성 → Zustand의 조건·노드 구성 → Play → `ensureStages` → `launch` → 약 20Hz `advance` → 원형 구역/체크포인트 접촉 → paused + Decision → 플레이어 선택 → 경유점·배율·회복 적용 → 다음 단계 → 종료 → 로컬 AAR + 기록 저장.

노드 편집기 배치(`position`)와 게임 좌표(`data.x/y`)는 독립적입니다. 필수 단계는 이벤트 노드의 `data.stage`로 정렬하며, 조건이 없는 과거 맵은 실행 전에 3개 체크포인트를 추가합니다. 유닛별로 진행 단계와 처리한 이벤트를 관리합니다.

## 로컬 AI 모듈

- `localGenerator.ts`: 테마·난이도·간단한 키워드를 받아 3단계 프리셋을 생성합니다.
- `localAdvisor.ts`: 경로 거리·노출·장비·감지·지원 계수로 예상값과 추천을 생성합니다.
- `review.ts`: 선택 전 스냅샷과 다음 선택/종료 스냅샷의 차이로 실측 타임라인과 점수·강평을 만듭니다.
- `provider.ts`: 후속 어댑터 개발용 함수 모음과 타입입니다. 현재 구현은 네트워크를 사용하지 않습니다.

## 저장

`store.ts`의 persist 대상은 맵·노드·연결·유닛 조건·최근 30개 결과입니다. 실행 중 좌표·궤적·일시정지 상태는 영속 대상이 아닙니다. JSON은 시나리오 조건만 공유하며 History는 해당 브라우저에 보존합니다. JSON은 숫자 범위, 노드 ID, 단계 순서, 연결과 유닛 수를 검증한 뒤 적용합니다.

## 수식 수정 시 함께 볼 곳

실제 소모/피해는 `simulation.ts`, 예상 소모/피해는 `ai/localAdvisor.ts`에 있습니다. 공통 장비 계수는 `gameSettings.ts`입니다. 계산 근거 표시와 README도 같은 의미를 유지하세요.

## 버전 자료

`docs/archive`의 PDF/ZIP, `docs/screenshots`의 이전 단계 화면, `server` 예제는 참고 자료입니다. 현재 실행 진입점은 `src/main.tsx`이고 현재 회귀 테스트는 `tests/local-engine.test.ts`입니다.
