# 함께 작업하기

1. 저장소 소유자가 GitHub Settings → Collaborators에서 친구의 GitHub 계정을 초대하고, 친구가 수락합니다.
2. 저장소를 clone하고 `npm ci`로 의존성을 설치합니다.
3. `main`에서 작업 브랜치를 만듭니다.

```sh
git switch main
git pull --ff-only
git switch -c feature/your-feature
npm ci
npm run dev
```

변경을 확인한 뒤 테스트와 빌드를 실행합니다.

```sh
npm test
npm run build
git add .
git commit -m "Describe the change"
git push -u origin feature/your-feature
```

GitHub에서 Pull Request를 만들고 서로 검토한 뒤 merge합니다. 동시에 같은 파일을 크게 고칠 때는 Issue/PR에서 담당 범위를 먼저 정하세요.

## 작업을 나누기 좋은 영역

- 화면/UX: `GameModals.tsx`, `RunTools.tsx`, `TacticalMap.tsx`, `styles.css`
- 엔진/수식: `simulation.ts`, `navigation.ts`, `ai/localAdvisor.ts`
- 맵/규칙: `ai/localGenerator.ts`, `stages.ts`, `gameSettings.ts`
- AAR/저장: `ai/review.ts`, `serialization.ts`, `store.ts`

장비 계수·피해·에너지·이벤트 규칙을 바꾸면 예상값과 실제 엔진에 같은 변경이 적용되는지 테스트하세요. 새로운 규칙은 사용자 가이드와 계산 근거 UI에도 반영합니다.

실제 API 키나 개인 환경 파일을 commit하지 마세요. 기본 앱은 API 없이 동작합니다. 현재 GitHub 저장소와 기존 웹 배포는 자동 연동되지 않습니다.
