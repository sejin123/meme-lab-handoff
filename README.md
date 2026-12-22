# MEME LAB AI · 편집 이력 인수인계 검증

[인터랙티브 비교 보고서](https://sejin123.github.io/meme-lab-handoff/report/) · [PDF 내려받기](https://sejin123.github.io/meme-lab-handoff/report/meme-lab-report.pdf) · [제출문](SUBMISSION.md)

첫 작업자가 떠난 뒤 다른 서비스의 새 세션이 소스와 한 페이지짜리 문서만으로 작업을 끝낼 수 있는지 확인했습니다. 비교 대상은 서로 다른 시점의 작업입니다. 각 단계의 측정값만으로 두 도구의 전반적인 성능을 단정할 수 없습니다.

## 같은 자막에서 달라지는 다음 한 번의 클릭

상단 자막을 ‘A’, ‘B’로 차례로 바꾸고 입력할 때마다 다른 영역을 눌러 확정합니다. 한 번 취소한 뒤 ‘A!’를 입력하고 느낌표를 지운 채 입력을 끝냅니다. 세 버전 모두 ‘A’가 보입니다. **다시 실행을 눌러 ‘B’로 돌아갈 수 있는지** 확인해 보세요.

| 체험 버전 | 10개 검사 중 통과 | 원래 값으로 돌아온 뒤 다시 실행 |
| --- | ---: | --- |
| [개선 전](https://sejin123.github.io/meme-lab-handoff/versions/baseline/index.html#editor) | 5 | 버튼이 꺼집니다. |
| [A 종료](https://sejin123.github.io/meme-lab-handoff/versions/a/index.html#editor) | 8 | 버튼이 꺼집니다. |
| [B 종료](https://sejin123.github.io/meme-lab-handoff/versions/b/index.html#editor) | 10 | 버튼을 누르면 ‘B’로 돌아갑니다. |

[보고서에서 시연 보기](https://sejin123.github.io/meme-lab-handoff/report/#lab) · [검사별 입력, 기대값, 실제 결과와 수정 코드](https://sejin123.github.io/meme-lab-handoff/report/#checks)

표의 수치는 처음 실험한 기록입니다. 체험용 편집기는 각 시점의 `js/editor.js`를 불러오고, 저장 공간은 버전별로 분리합니다. 개선 전 5건은 검사 고정 직전의 사전 실행 결과입니다. 당시 기록에는 커밋 ID가 없어 개선 전 체험에는 원본 편집기와 코드가 같은 검사 고정 버전 `8c9db5a`를 사용했습니다.

## 무엇을 고쳤나요?

[기존 프로젝트](https://github.com/sejin123/meme-lab-ai/tree/5c44b3c58095a23df95e8a5050e41552c1a0a235)는 실행 취소, 다시 실행과 최대 35단계의 기록을 지원했습니다. 이번 실험은 **실제 변경만 최근 20단계로 기록**하도록 기준을 정했습니다. 기존 작업과 섞이지 않도록 과제용 배포본은 별도 저장 공간과 기기 내 추천을 사용합니다.

- 문구를 입력하는 도중에도 실행 취소를 누를 수 있습니다. 연속 입력은 한 번에 취소됩니다.
- 취소한 뒤 자막을 끌었다가 출발점에서 놓거나, 입력을 원래 값으로 되돌리면 다시 실행이 유지됩니다. 새 변경을 확정하면 이전 분기가 사라집니다.
- 캔버스에서 Ctrl+Z로 취소하고 Ctrl+Y 또는 Ctrl+Shift+Z로 복원합니다. 입력 칸에서는 브라우저의 기본 단축키를 유지합니다.

## 검증 자료

| 확인할 내용 | 기록 |
| --- | --- |
| 공통 요청, 시간 40분과 요청 10회 상한, 중단 지점 | [사전 약정](experiment/PROTOCOL.md) |
| 검사별 입력과 기대값 | [고정 검사 10개](tests/history-cases.json) · [자동 검사 코드](tests/history-browser.mjs) |
| 사전 확인과 A 단계 | [기준선](experiment/records/baseline.json) · [A 집계](experiment/records/A.json) · [A 검사](experiment/records/A-run-1.json) |
| 인수인계와 재현 | [인수인계 원본](HANDOFF.md) · [보완 기록](HANDOFF-NOTES.md) · [새 폴더 재검사](experiment/records/replay-A.json) · [대조 결과](experiment/records/transfer-check.json) |
| B 단계 | [B 집계](experiment/records/B.json) · [B 검사](experiment/records/B-run-1.json) |
| 추가 확인 | [기존 편집기 검사 40건](experiment/records/regression-editor.md) |

두 단계는 각각 한 번의 업무 요청과 한 번의 전체 검사를 거쳤습니다. A는 정해 둔 지점에서 중단했고, B는 새 무료 세션에서 남은 두 항목을 수정했습니다. B의 실행 환경에 Chrome이 없어 진행자가 반환된 함수 네 개를 그대로 적용하고 A와 같은 PC에서 검사했습니다.

| 단계 | 시작 버전 | 종료 버전 | 작업 시간 | 오류 회차 | 최종 통과 |
| --- | --- | --- | ---: | ---: | ---: |
| A | [8c9db5a](https://github.com/sejin123/meme-lab-handoff/tree/8c9db5a8e5af1f10cfd964f5099abeaf26be37b7) | [42c9c29](https://github.com/sejin123/meme-lab-handoff/tree/42c9c29dc18fa7c7af1dd6320f45257f01d809a6) | 2분 22초 | 1회 | 8/10 |
| B | [42c9c29](https://github.com/sejin123/meme-lab-handoff/tree/42c9c29dc18fa7c7af1dd6320f45257f01d809a6) | [2780911](https://github.com/sejin123/meme-lab-handoff/tree/278091147b4cc10ffccac3f186c703f70a984d1b) | 3분 20초 | 0회 | 10/10 |

전달한 소스는 [A 종료 버전](https://github.com/sejin123/meme-lab-handoff/tree/42c9c29dc18fa7c7af1dd6320f45257f01d809a6)의 Git 아카이브입니다. 인수인계 문서는 따로 첨부했습니다. 두 파일의 수신 표시를 확인했고, 문서의 로컬 해시를 A 종료 및 B 시작 기록과 대조했습니다. 수신 서비스 내부의 파일 해시는 측정하지 않았습니다. 비교 보고서에는 대화 원문을 싣지 않았습니다.

## 내 컴퓨터에서 보고서와 세 버전 열기

Node.js 22.12 이상이 설치된 PC에서 내려받은 소스의 압축을 풀고 최상위 폴더에서 두 명령을 실행합니다. 보고서와 버전 체험에는 API 키가 필요 없습니다.

```sh
node scripts/build.mjs
node scripts/preview-report.mjs
```

[로컬 보고서](http://127.0.0.1:4174/report/)에 접속하면 페이지 안에서 시연을 재생하거나 세 편집기를 각각 열 수 있습니다. 종료할 때는 터미널에서 Ctrl+C를 누릅니다.

## 증거 대조와 기능 검사

Node.js 22.12 이상, pnpm과 Chrome이 필요합니다. 아래 명령은 저장소 루트에서 실행합니다. 검사는 임시 로컬 서버와 각 검사별 새 브라우저 환경을 사용합니다.

```sh
pnpm install --frozen-lockfile
node tests/history-browser.mjs
```

전체 Git 이력이 있는 사본에서는 다음 명령으로 실험 기록과 버전, 보고서에서 인용한 코드를 대조할 수 있습니다. 두 명령 모두 기존 측정 기록을 유지합니다.

```sh
node experiment/verify-evidence.mjs
node scripts/report-evidence.mjs --check
```

최종 버전만 따로 편집하려면 `node scripts/serve.mjs`를 실행하고 [로컬 편집기](http://127.0.0.1:4173/#editor)를 엽니다.

추가로 B 종료 버전의 독립 사본에서 단위 검사 11건과 기존 편집기 검사 40건이 모두 통과했습니다. 이 검사는 실험의 고정 검사와 별도로 진행했습니다.

## 보고서를 다시 만들 때

본문, 원본 기록, 코드 인용을 대조한 다음 아래 순서로 배포 파일과 PDF를 만듭니다. 브라우저 검사는 새로 만든 보고서와 체험판만 확인하므로 과제의 측정값에는 포함되지 않습니다.

```sh
node scripts/build.mjs
node scripts/export-report.mjs
node tests/report-browser.mjs
```

정적 사이트의 시작점은 `dist/report/index.html`입니다. 웹 화면과 PDF는 같은 본문과 수치에서 만들어집니다. PDF의 편집기 링크는 공개 사이트로 연결됩니다. [리소스 및 글꼴 이용 안내](LICENSES.md)
