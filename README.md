# TAC-FLOW RTS

API 없이 브라우저에서 동작하는 **가상의 2D 유닛 전략 시뮬레이션 게임**입니다.

[게임 실행](https://tac-flow-simulator.stoutdogwood512.chatgpt.site/) · [사용 가이드](docs/USER_GUIDE.ko.md) · [API 연결 안내](docs/API_SETUP.ko.md) · [협업 안내](CONTRIBUTING.md) · [구조 설명](docs/ARCHITECTURE.ko.md)

## 내 키를 붙여 넣어 AI 사용하기 (선택)

```sh
npm ci
npm run ai:setup
```

생성된 `.env.local`의 `OPENAI_API_KEY=PASTE_YOUR_KEY_HERE`에서 오른쪽만 내 키로 바꾸고 저장하세요. 그 뒤:

```sh
npm run start:ai
```

http://127.0.0.1:8787 에서 새 게임판의 유료 AI 체크박스나 결과의 유료 추가 해설 버튼을 직접 선택할 때만 API를 사용합니다. 기본은 하루 합계 5회·요청 사이 30초·출력 2200토큰 제한이며 실패도 횟수에 포함합니다. 자동 재시도하지 않습니다. 이는 계정 전체의 금액 한도가 아닙니다.

키는 서버 환경변수에만 보관하며 `.env.local`과 횟수 기록 `.local/`은 Git에 포함하지 않습니다. 기존 공유 사이트와 단일 HTML은 무료 모드입니다. [아주 자세한 연결 순서](docs/API_SETUP.ko.md)

## 친구와 개발 시작하기

Node.js **24 이상**을 설치하고 저장소를 clone한 뒤 실행하세요.

```sh
npm ci
npm run dev
```

기본 주소: http://127.0.0.1:5173

```sh
npm test        # 엔진·초보자 연습 테스트
npm run build  # TypeScript 검사 및 Vite 프로덕션 빌드
```

API 키와 서버 설정은 필요하지 않습니다. 설치 없이 사용하려면 `public-demo/TAC-FLOW.html`을 Chrome/Edge에서 여세요.

## 현재 구현: v0.6

- 상단 `초보자 연습`에서 언제든 전용 연습 지도 실행: 캐릭터 정하기 → 지도 만들기 → 시작 → 세 번 선택 → 결과 보기
- 처음 방문하면 안내 표시, 단계별 실제 버튼 강조, 쉬운 한글과 용어 풀이 제공
- 연습 종료 시 원래 게임과 설정 복원, 연습 결과는 일반 기록과 분리
- 1~5개 캐릭터, 빠른형/기본형/튼튼한형, 빠르기·에너지·감지 거리 설정
- React Flow 노드 편집기와 Inspector, 실시간 SVG 맵 및 궤적
- 접촉 → 방해 구역 → 최종 진입의 3단계 자동 정지와 플레이어 전략 선택
- 우회 / 돌파 / 재정비·후퇴에 따른 경로·속도·HP·에너지 변화
- 옵션별 예상 점수·잔량·시간 및 계산 근거
- AAR 점수·등급, 실측 타임라인, 규칙 기반 Strength/Improvement
- 최근 30개 실행의 localStorage 저장·비교, 조건 JSON 내보내기/불러오기
- 완전 로컬 맵 생성 및 분석. 외부 AI 연결용 함수는 `src/ai/`에 분리
- 선택형 OpenAI 지도 생성·결과 추가 해설, 로컬 전용 서버·지속되는 횟수 제한·응답 검증·무료 전환

확률 표시는 게임 규칙에 따른 추정 점수입니다. 실제 세계의 작전·비행·무기 성능을 모델링하지 않습니다.

![전략 어드바이저](docs/screenshots/local-advisor-preview.png)

## 주요 파일

| 경로 | 담당 기능 |
| --- | --- |
| `src/store.ts` | Zustand 상태·저장·실행·선택·종료 |
| `src/simulation.ts` | 시간 진행·이동·이벤트·HP/에너지 |
| `src/navigation.ts` | 원형 구역 교차·우회 경로 |
| `src/stages.ts` | 필수 판단 지점 보장 |
| `src/gameSettings.ts` | 유닛 편성과 장비 계수 |
| `src/ai/` | 로컬 맵 생성·전략 계산·AAR 규칙 |
| `src/serialization.ts` | 조건 JSON 검증·복원 |
| `src/RunTools.tsx` | 설정·History·Import/Export·AAR UI |
| `tests/local-engine.test.ts` | 엔진·분기·설정·복원 검증 |

## 포함된 자료

- `docs/USER_GUIDE.ko.md`: 최신 v0.5 기능과 수식 설명
- `docs/ARCHITECTURE.ko.md`: 상태·계산·분기·저장 구조
- `docs/screenshots/`: 개발 단계별 화면 예시
- `docs/archive/`: 초기 Phase 02 PDF 및 공유 패키지. **과거 버전이므로 최신 기능과 다릅니다.**
- `server/ai-service.mjs`, `server/local-server.mjs`: 선택형 OpenAI 연결과 내 컴퓨터 전용 서버
- `server/scenario-api.mjs`: 과거 예제이며 현재 실행 경로에서는 사용하지 않음
- `public-demo/TAC-FLOW.html`: 현재 오프라인 단일 HTML 배포본

`node_modules`, 재생성 가능한 `dist`, 캐시, 개인 환경변수와 작업용 임시 파일은 Git에서 제외합니다. 의존성은 `package-lock.json`과 `npm ci`로 복원합니다.

## 빌드와 공유

`npm run build` 후 `dist/`를 정적 호스팅에 배포할 수 있습니다. 단일 파일 배포본은 `npm run build:standalone`으로 갱신합니다. GitHub에 push하거나 Pull Request를 만들면 GitHub Actions가 테스트와 빌드를 실행합니다.

현재 ChatGPT Sites 공유 주소와 GitHub는 독립적입니다. GitHub push만으로 기존 공유 사이트가 자동 갱신되지는 않습니다.

## 데이터 및 라이선스

설정과 기록은 방문자별 브라우저에 저장합니다. 저장소에는 개인 실행 이력·브라우저 저장 데이터·실제 API 키를 포함하지 않습니다. JSON은 조건을 복원하고, 기록 목록은 해당 브라우저에 유지됩니다.

이 프로젝트 자체의 재사용 라이선스는 아직 지정하지 않았습니다. 포함된 오픈소스 의존성의 라이선스는 `THIRD-PARTY-NOTICES.txt`를 참고하세요.
