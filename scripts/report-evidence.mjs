// 전체 Git 이력이 있는 사본에서 실행한다. --check는 파일을 쓰지 않는다.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const cwd = fileURLToPath(root);
const output = 'report/evidence.js';
const published = '00d736ab767585f7550e59b27d4fee967dfaa0a9';
const editor = 'js/editor.js';
const cases = 'tests/history-cases.json';
const runner = 'tests/history-browser.mjs';
const protocol = 'experiment/PROTOCOL.md';
const records = 'experiment/records/';
const lf = text => text.replace(/\r\n?/g, '\n');
const read = path => lf(readFileSync(new URL(path, root), 'utf8'));
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
const source = (ref, path) => lf(git('show', ref + ':' + path));
const sha = text => createHash('sha256').update(text).digest('hex');

// 실측 원문과 보고서 데이터를 처음 공개한 커밋에 고정한다.
function original(path) {
  const text = read(path);
  assert.equal(sha(text), sha(source(published, path)), path + ' 공개 원본과 불일치');
  return text;
}
const record = name => JSON.parse(original(records + name + '.json'));

const actual = {
  T01: '‘주말’을 입력하고 커서를 입력 칸에 둔 채로는 실행 취소를 누를 수 없었습니다.',
  T02: '빨강으로 바꾼 자막이 한 번에 흰색으로 돌아왔고 화면도 처음과 같았습니다.',
  T03: '글자 크기를 72에서 84를 거쳐 96까지 키웠습니다. 한 번 취소하자 72로 돌아왔습니다.',
  T04: '자막을 (0.60, 0.30)까지 끌고 한 번 취소하자 처음 위치 (0.50, 0.13)로 돌아왔습니다.',
  T05: '크기, 색, 문구 순으로 취소됐습니다. 다시 실행하자 ‘주말’, 빨강, 크기 96이 차례로 적용됐습니다.',
  T06: '‘A!’를 ‘A’로 되돌리자 다시 실행이 꺼졌습니다. 자막을 끌어 제자리에 놓은 뒤에도 ‘B’를 복원할 수 없었습니다.',
  T07: '‘C’를 확정하자 다시 실행이 꺼졌습니다. Ctrl+Y를 눌러도 ‘C’가 남았고 한 번 취소하자 ‘A’로 돌아왔습니다.',
  T08: 'Ctrl+Shift+Z로는 ‘주말’이 돌아왔지만 다시 취소한 뒤 Ctrl+Y를 누르자 원래 문구가 그대로 남았습니다.',
  T09: '가운데 정렬을 두 번 누르고 한 번 취소해도 자막이 화면 가운데 (0.50, 0.50)에 남았습니다.',
  T10: '21번 편집하고 20번 취소해 ‘01’까지 돌아왔지만 실행 취소 버튼은 계속 켜져 있었습니다.',
};

// 줄 번호는 각 항목이 처음 통과한 단계의 시작·종료 커밋을 기준으로 한다.
const fixes = {
  T01: {
    stage: 'B', before: [165, 168], after: [165, 169], related: [206, 211], relatedLabel: '입력 중 버튼 갱신',
    cause: '확정한 편집 기록만 보고 버튼을 켜서 첫 입력 중에는 취소할 내용이 없다고 판단했습니다.',
    change: '글자를 입력할 때마다 입력 전과 현재 내용을 비교해 취소 버튼을 바로 켭니다.',
    impact: '입력 칸을 벗어나지 않고도 ‘주말’ 두 글자를 한 번에 취소할 수 있습니다.',
  },
  T06: {
    stage: 'B', before: [198, 203], after: [199, 205], related: [1061, 1070], relatedLabel: '드래그 종료 처리',
    cause: '문구나 위치가 처음과 같아도 새 편집으로 기록하면서 다시 실행할 내용을 지웠습니다.',
    change: '입력과 드래그가 끝날 때 시작과 끝을 비교해 실제로 달라진 경우에만 기록합니다.',
    impact: '느낌표를 썼다 지우고 자막을 제자리에 놓아도 다시 실행 한 번으로 ‘B’를 복원할 수 있습니다.',
  },
  T08: {
    stage: 'A', before: [1071, 1074], after: [1086, 1092],
    cause: '캔버스에서 다시 실행하는 단축키에 Ctrl+Y가 빠져 있었습니다.',
    change: '기존 Ctrl+Shift+Z를 유지하고 Ctrl+Y로도 다시 실행할 수 있게 했습니다.',
    impact: '캔버스에서 Ctrl+Z로 취소한 자막을 Ctrl+Y로 바로 되살릴 수 있습니다.',
  },
  T09: {
    stage: 'A', before: [164, 167], after: [177, 182],
    cause: '이미 가운데에 있는 자막을 다시 정렬해도 취소할 단계가 하나 더 생겼습니다.',
    change: '명령을 실행하기 전과 후의 편집 내용을 비교해 값이 같으면 기록을 건너뜁니다.',
    impact: '가운데 정렬을 두 번 눌러도 한 번만 취소하면 자막이 원래 자리로 돌아옵니다.',
  },
  T10: {
    stage: 'A', before: [148, 148], after: [32, 32], related: [159, 164], relatedLabel: '20단계 제한 적용',
    cause: '기존 편집기는 35단계까지 보관했습니다. 이번 과제에서는 검사 전에 한도를 20단계로 정했습니다.',
    change: '보관 한도를 35단계에서 20단계로 줄이고 한도를 넘으면 가장 오래된 기록부터 지웁니다.',
    impact: '21번 편집한 뒤 20번 취소하면 ‘01’에서 멈춥니다. 다시 실행하면 ‘21’까지 돌아갈 수 있습니다.',
  },
};

function checkResults(defs, report, runs) {
  const fields = ({ id, title, input, expected }) => ({ id, title, input, expected });
  assert.deepEqual(report.checks.map(fields), defs, '보고서 검사 항목·입력·기대값');
  for (const [name, run] of Object.entries(runs)) {
    assert.deepEqual(run.results.map(fields), defs, name + ' 검사 항목·입력·기대값');
    const passed = run.results.filter(row => row.status === 'PASS').length;
    assert.deepEqual(run.summary, { total: defs.length, passed, failed: defs.length - passed }, name + ' 집계');
    for (const [i, row] of run.results.entries()) {
      const label = name + ' ' + row.id;
      const { observed } = row;
      // T01과 T06은 버튼이 켜진 경우에만 후속 조작을 관측한다.
      const full = runs.B.results[i].observed;
      const count = full.length - (row.status === 'FAIL' && ['T01', 'T06'].includes(row.id) ? 3 : 0);
      const criteria = ({ label, expected }) => ({ label, expected });
      assert.deepEqual(observed.map(criteria), full.slice(0, count).map(criteria), label + ' 관측 조건·기대값');
      assert.equal(row.status, observed.every(o => o.ok) ? 'PASS' : 'FAIL', label + ' 관측 판정');
    }
  }
  // 항목·순서·입력·기대값이 모두 같고 실행기 원문도 같을 때만 0건으로 표시한다.
  return { deleted: 0, relaxed: 0, changed: 0 };
}

function build() {
  const a = record('A'), b = record('B'), transfer = record('transfer-check');
  const runs = {
    baseline: record('baseline'), A: record('A-run-1'), replay: record('replay-A'), B: record('B-run-1'),
  };
  const report = JSON.parse(original('report/data.js').replace(/^window\.REPORT\s*=\s*/, '').replace(/;\s*$/, ''));
  const defs = JSON.parse(read(cases));
  const url = (ref, path) => report.sourceUrl + '/blob/' + ref + '/' + path;
  const raw = name => url(published, records + name + '.json');

  // 원래 검증기는 검사 정의·실행기, 시간·요청 수, 종료 커밋, 재현 순서와 해시를 읽기만 한다.
  const verifier = 'experiment/verify-evidence.mjs';
  original(verifier);
  execFileSync(process.execPath, [verifier], { cwd, stdio: 'inherit' });
  for (const ref of [a.startHead, a.endHead, b.endHead]) {
    for (const path of [protocol, 'experiment/session.mjs']) {
      assert.equal(sha(source(ref, path)), sha(read(path)), ref + ' ' + path);
    }
  }
  for (const path of [editor, cases, runner, protocol]) {
    assert.equal(sha(source(a.endHead, path)), transfer.sourceSha256[path], '인계 소스 ' + path);
  }

  // 기준선 JSON에는 커밋 ID가 없다. 고정 직전 측정과 대조용 버전을 구분한다.
  const version = a.startHead;
  const frozenAt = Date.parse(git('show', '-s', '--format=%cI', version).trim());
  assert(Date.parse(runs.baseline.finishedAt) < frozenAt && frozenAt < Date.parse(a.startedAt), '측정·고정·A 시작 순서');
  assert.equal(git('rev-parse', version + '^:' + editor), git('rev-parse', version + ':' + editor),
    '최초 가져오기와 고정 버전의 편집기 원문');
  const unchanged = checkResults(defs, report, runs);
  const replayMatch = runs.A.results.filter((row, i) => {
    const other = runs.replay.results[i];
    assert.deepEqual(row.observed, other.observed, row.id + ' 새 폴더 관측값');
    return row.id === other.id && row.status === other.status;
  }).length;
  const sameVersion = [b.startHead, transfer.commit, transfer.replayHead].every(ref => ref === a.endHead);
  const handoffHash = sha(original('HANDOFF.md'));
  const sameHandoff = [a.handoffSha256, b.handoffSha256, transfer.handoffSha256, transfer.filesSha256['HANDOFF.md']]
    .every(hash => hash === handoffHash);
  assert(sameVersion && sameHandoff && replayMatch === defs.length, '인계 및 재현');

  const lines = new Map([version, a.endHead, b.endHead].map(ref => [ref, source(ref, editor).split('\n')]));
  const codeUrl = (ref, [from, to]) => url(ref, editor) + '#L' + from + (to === from ? '' : '-L' + to);
  const excerpt = (ref, [from, to]) => {
    const part = lines.get(ref).slice(from - 1, to);
    assert.equal(part.length, to - from + 1, '코드 발췌 범위');
    return part.join('\n');
  };
  const rows = runs.baseline.results.map(({ id, status }, i) => {
    const pass = status === 'PASS';
    const stage = pass ? undefined : runs.A.results[i].status === 'PASS' ? 'A' : 'B';
    assert.equal(fixes[id]?.stage, stage, id + ' 첫 통과 단계');
    assert(actual[id] && runs.B.results[i].status === 'PASS', id + ' 결과');
    let fix = null;
    if (stage) {
      const { startHead: start, endHead: end } = stage === 'A' ? a : b;
      const { before, after, related, ...details } = fixes[id];
      fix = {
        ...details, before: excerpt(start, before), after: excerpt(end, after),
        beforeUrl: codeUrl(start, before), afterUrl: codeUrl(end, after),
      };
      if (related) fix.relatedUrl = codeUrl(end, related);
    }
    return [id, { pass, actual: actual[id], fix }];
  });
  const { passed, total } = runs.baseline.summary;
  return {
    baseline: { version, passed, total },
    cases: Object.fromEntries(rows),
    proof: {
      handoffHash, casesHash: sha(read(cases)), runnerHash: sha(read(runner)),
      replayMatch, ...unchanged, sameVersion, sameHandoff,
      replayUrl: raw('transfer-check'), handoffUrl: url(published, 'HANDOFF.md'), protocolUrl: url(version, protocol),
      recordAUrl: raw('A'), recordBUrl: raw('B'), baselineUrl: raw('baseline'),
    },
  };
}

try {
  const args = process.argv.slice(2);
  assert(!args.length || (args.length === 1 && args[0] === '--check'), 'node scripts/report-evidence.mjs [--check]');
  const evidence = build();
  const text = 'window.EVIDENCE = ' + JSON.stringify(evidence, null, 2) + ';\n';
  if (args.length) {
    assert(read(output) === text, output + ' 불일치. node scripts/report-evidence.mjs로 다시 생성하세요.');
  } else {
    writeFileSync(new URL(output, root), text);
  }
  const { passed, total } = evidence.baseline;
  console.log(output, args.length ? '일치' : '생성', '· 개선 전', passed + '/' + total,
    '· 재현 일치', evidence.proof.replayMatch + '/' + total, '· 코드 전후 대조', total - passed + '건');
} catch (error) {
  console.error('보고서 근거 대조 실패', error.message);
  process.exitCode = 1;
}
