# Eunchan Lee — personal academic homepage

이은찬의 영문 연구자 홈페이지입니다. Minjae Kim 사이트를 참고한 짙은 남색 첫 화면, 금색 강조, 시스템 산세리프 서체와 흰 배경의 문서형 세부 페이지를 사용합니다. Node.js의 기본 기능만으로 완성된 HTML을 생성하며, 페이지 내용과 메뉴는 JavaScript를 꺼도 표시됩니다.

## 로컬 미리보기

Node.js 22 이상에서 실행합니다. 패키지 설치는 필요 없습니다.

```powershell
node scripts/preview.mjs
```

브라우저에서 http://127.0.0.1:4173 으로 접속합니다. `content/profile.json` 또는 `assets/` 수정 시 자동으로 다시 생성되며 브라우저 새로고침으로 확인할 수 있습니다. 템플릿인 `scripts/site.mjs`를 수정했다면 미리보기 서버를 다시 시작하세요.

```powershell
node scripts/check.mjs
node scripts/build.mjs
```

생성된 `dist/index.html`을 직접 열어도 홈페이지를 확인할 수 있습니다.

## 페이지 구성

- `/`: 이름, 소속, 소개, 이메일과 학술 프로필
- `/research.html`: 연구 관심사와 Mutual Visibility 소프트웨어
- `/publications.html`: 학술지 논문과 저서
- `/talks.html`: 발표·포스터와 공동저자 학회 실적
- `/cv.html`: 학력·경력·논문·발표·교육·수상·봉사·학교·언어 및 전체 PDF CV

상단 메뉴는 별도 HTML 페이지로 연결됩니다. 각 페이지는 직접 접속하거나 새로고침할 수 있고 현재 메뉴가 표시됩니다. 새 페이지를 추가할 때는 `scripts/site.mjs`의 `sitePages()`에 등록하면 메뉴·빌드·사이트맵·링크 검증에 함께 반영됩니다.

## 내용 수정

내용은 `content/profile.json`, 디자인은 `assets/styles.css`, HTML 생성은 `scripts/site.mjs`에서 관리합니다. 앞으로 이 프로젝트 대화에 수정 내용을 보내주면 같은 파일에 반영합니다.

- `name`, `nativeName`, `role`, `department`, `institution`: 이름과 현재 소속
- `introduction`, `about`: 소개. HTML을 넣지 않는 일반 텍스트입니다.
- `research`: 연구 프로젝트와 관측 주제. `title`, `focus`, `description`, `details`(추가 문단), `links`를 사용합니다. `relatedTalks`에는 `talks[].id` 또는 `conferenceContributions[].id`를 적으면 발표 페이지의 해당 항목으로 연결됩니다. `shortVenue`는 관련 발표 링크 옆의 짧은 행사명입니다.
- `ongoingProjects`: 연구 계획·분석 단계의 주제 목록. 각 항목의 `title`을 Research의 Ongoing projects에 표시하며, 논문 실적이나 CV 목록에는 포함하지 않습니다.
- `publications`, `talks`: 확인된 논문과 발표를 추가하면 메뉴와 본문에 자동으로 나타납니다. 빈 목록은 표시하지 않습니다.
- `profiles`: Google Scholar, ORCID, NASA ADS, GitHub 주소. 없는 링크는 숨깁니다.
- `email`: 홈페이지에 공개할 이메일
- `portrait`: 사진을 `assets/images/`에 넣고 `src`, `alt`, 필요하면 `caption`을 지정합니다. 사진이 없으면 사진 없는 문서형 구성을 사용합니다.
- `cv`: PDF를 `assets/documents/`에 넣고 `url`에 파일 경로를 적습니다. 예: `assets/documents/eunchan-lee-cv.pdf`. `note`에 파일의 범위를 명시할 수 있습니다. 웹과 PDF에는 갱신 날짜를 표시하지 않습니다.
- `education`, `experience`, `awards`: CV 페이지에 표시할 이력. 없는 날짜나 실적은 추정하지 않습니다.
- `teaching`, `training`, `service`, `books`: 조교 활동, 학교·워크숍 참여, 학술·편집 활동, 저서 이력
- `conferenceContributions`: 공동저자 학회 실적. 발표자가 확인된 항목은 별도로 표시하며 학술지 논문과 구분합니다.
- `talks[].status`: `Scheduled`를 사용하면 예정 발표임을 표시합니다. 날짜가 지났다는 이유로 발표 완료로 자동 변경하지 않습니다.
- `talks[].id`, `conferenceContributions[].id`: 다른 페이지에서 특정 발표를 가리킬 때 사용하는 고유 영문 ID. 한 번 공개한 ID는 유지합니다.
- `talks[].authors`, `conferenceContributions[].authors`: 발표에 기재된 순서의 전체 저자 명단. CV 웹페이지와 PDF에서 본인 이름을 굵게 표시합니다.
- `academicActivities`: 발표 실적과 별도로 기록하는 회의·연구실 학술 활동 참여. 연구 방문과 현장 측정은 `experience`, 학교는 `training`에서 관리합니다.
- `site.updated`: 확인된 내용을 수정한 날짜

항목 작성 예시는 [content/EXAMPLES.md](content/EXAMPLES.md)에 있습니다. 실제 논문·학위·실적 대신 예시를 공개하지 마세요.

## 공개용 PDF 갱신

PDF는 같은 `content/profile.json`에서 생성합니다. ReportLab이 설치된 Python으로 `scripts/build-cv.py`를 실행하면 `output/pdf/eunchan-lee-cv.pdf`와 배포 자산 `assets/documents/eunchan-lee-cv.pdf`가 함께 갱신됩니다. 원본 CV처럼 US Letter, 가운데 이름, 흑백 세리프 글꼴, 구분선, 우측 날짜를 사용합니다. Windows의 Times New Roman·바탕·맑은 고딕 Bold를 PDF에 포함하며 다른 글꼴 디렉터리는 `--font-dir`로 지정합니다. 생성 후 모든 페이지를 렌더링하고 확인합니다.

Python 도구는 편집할 때만 필요합니다. GitHub Actions는 저장소에 포함된 PDF를 정적 파일로 배포합니다.

기존 출력 파일을 PDF 뷰어에서 열고 있어 덮어쓸 수 없으면 `--output output/pdf/eunchan-lee-cv-2026-12.pdf`처럼 다른 출력 이름을 지정할 수 있습니다. 웹 다운로드 파일의 URL은 그대로 유지됩니다.

## GitHub Pages 배포

배포 대상은 [ecsupernova78.github.io](https://ecsupernova78.github.io/)이며 저장소 이름은 `ecsupernova78.github.io`입니다. 다른 프로젝트 저장소의 하위 경로에도 상대 링크가 작동합니다.

1. 저장소를 만들고 이 소스를 `main`에 올립니다.
2. 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다.
3. `site.url`에 최종 HTTPS 주소를 적고 실제 내용 확인 후 `site.draft`를 `false`로 변경합니다.
4. `main`에 push하면 `.github/workflows/pages.yml`이 내용·내부 링크를 확인하고 배포합니다.

`node scripts/build.mjs --production`은 draft 상태이거나 최종 주소가 없는 경우 실패합니다. 로컬 작업 초안이 공개되는 것을 막기 위한 프로젝트 동작입니다. 실제 승인 여부는 사용자와의 대화에서 확인합니다.

GitHub 공식 문서: [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), [사용자 지정 워크플로](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Render 대안

동일 저장소를 Render의 **Static Site**로 연결하거나 `render.yaml`로 생성합니다.

- Build command: `node scripts/check.mjs && node scripts/build.mjs --production`
- Publish directory: `dist`
- `site.url`: 실제 Render URL 또는 사용자 도메인

별도 백엔드·데이터베이스·유료 Web Service가 필요하지 않습니다. [Render Static Sites 안내](https://render.com/docs/static-sites).

## 현재 내용의 근거

- 이름, 소속, 학위과정, 연구 관심사, 영문 중심 구성: 2026-12-04 사용자 제공.
- Mutual Visibility 프로젝트: 사용자가 언급한 기존 작업의 README와 GitHub 저장소.
- 이메일, ORCID, Google Scholar 및 GitHub 계정: 2026-12-04 사용자 제공·확인.
- 논문 두 편: 사용자가 본인 논문이라고 확인했으며, 서지정보는 [2025년 KCI 기록](https://www.kci.go.kr/kciportal/landing/article.kci?arti_id=ART003209899)과 [2023년 KCI 기록](https://www.kci.go.kr/kciportal/landing/article.kci?arti_id=ART003030665)으로 검증했습니다. 공식 영문 제목을 사용하되 2025년 기록의 `Confessionin` 붙임 표기만 `Confession in`으로 바로잡았습니다. 공저자 이름과 저널명은 원문 표기를 보존합니다.
- 학력·경력·조교·수상·학교·저서 이력은 사용자가 제공한 2025년 11월 CV를 바탕으로 반영했습니다. 현재 소속은 사용자가 확인한 KAIST 석박통합과정입니다.
- 학회 초록 두 건, 사용자가 복사해 준 연구실 행사 기록, 공개 학회 프로그램을 반영했습니다. 자세한 근거와 아직 확인하지 못한 종료일은 [콘텐츠 근거](content/SOURCES.md)에 기록합니다.
- 사진은 제공받은 후 반영합니다.

외부 분석 스크립트나 방문자 추적, 외부 폰트 호출을 추가하지 않았습니다.
