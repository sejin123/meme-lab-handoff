// 저장소 최상위에서 전체 Git 이력과 제출 파일을 읽기 전용으로 대조한다.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync as read } from 'node:fs';
import { isDeepStrictEqual as equal } from 'node:util';

const dir = 'experiment/records/';
const cases = 'tests/history-cases.json', runner = 'tests/history-browser.mjs';
const sha = data => createHash('sha256').update(data).digest('hex');
const lf = data => sha(data.toString().replace(/\r\n?/g, '\n'));
const git = (...args) => execFileSync('git', args, { stdio: 'pipe' });
const json = name => JSON.parse(read(dir + name + '.json'));
const check = (ok, label) => { if (!ok) throw new Error(label); };
const ids = new Set();
function ordered(...times) {
  const stamps = times.map(Date.parse);
  return stamps.every((t, i) => Number.isFinite(t) && (!i || t >= stamps[i - 1]));
}
function verified(path, hash) {
  const data = read(path);
  check(sha(data) === hash || lf(data) === hash, path + ' SHA-256');
  return data;
}

// session.mjs의 마지막 검사 시점 파일 목록 및 내용과 실제 종료 커밋을 비교한다.
function snapshot(ref) {
  const tree = git('ls-tree', '-rz', ref).toString().split('\0').filter(Boolean);
  const blobs = tree.map(row => row.split('\t')[0].split(' ')[2]);
  const batch = execFileSync('git', ['cat-file', '--batch'], {
    input: blobs.join('\n') + '\n', maxBuffer: 64 * 1024 * 1024, stdio: 'pipe',
  });
  let offset = 0;
  const files = tree.map(row => {
    const newline = batch.indexOf(10, offset);
    const length = Number(batch.toString('ascii', offset, newline).split(' ')[2]);
    const bytes = batch.subarray(newline + 1, newline + 1 + length);
    offset = newline + length + 2;
    return [row.slice(row.indexOf('\t') + 1), bytes.includes(0) ? sha(bytes) : lf(bytes)];
  });
  return sha(JSON.stringify(files));
}

function run(path, hash, defs) {
  const r = JSON.parse(verified(path, hash));
  check(r.runId && !ids.has(r.runId) && r.results.length === 10, path + ' 실행 ID 및 항목 수');
  ids.add(r.runId);
  check(defs.every((d, i) => Object.keys(d).every(k => r.results[i][k] === d[k])
    && ['PASS', 'FAIL'].includes(r.results[i].status)), path + ' 검사 순서 및 내용');
  const passed = r.results.filter(row => row.status === 'PASS').length;
  check(equal(r.summary, { total: 10, passed, failed: 10 - passed }), path + ' 집계');
  return r;
}

function stage(name, s, defs, report) {
  check(s.stage === name && s.runs.length > 0 && s.startHead !== s.endHead, name + ' 단계');
  git('merge-base', '--is-ancestor', s.startHead, s.endHead);
  check(s.requestTimes[0] === s.startedAt && s.requestCount === s.requestTimes.length
    && ordered(...s.requestTimes, s.endedAt), name + ' 요청 시각 및 횟수');
  const ms = Date.parse(s.endedAt) - Date.parse(s.startedAt);
  check(ms === s.elapsedMs && equal(s.limits, { minutes: 40, requests: 10 })
    && ms <= 2400000 && s.requestCount <= 10 && s.overLimit === false, name + ' 시간 및 요청 한도');
  let previous = s.startedAt;
  const runs = s.runs.map((entry, i) => {
    const path = dir + name + '-run-' + (i + 1) + '.json';
    check(entry.file === path && entry.run === i + 1, path + ' 순번');
    const r = run(path, entry.sha256, defs);
    check(r.run === entry.run && r.runId === entry.runId && equal(r.summary, entry.summary)
      && ordered(previous, r.startedAt, r.finishedAt, s.endedAt), path + ' 실행 기록');
    previous = r.finishedAt;
    return r;
  });
  const last = runs.at(-1);
  const errors = runs.filter(r => r.summary.failed > 0).length;
  check(errors === s.failedRuns && equal(s.lastResult, last.summary)
    && s.complete === (last.summary.passed === 10), name + ' 최종 결과');
  check(snapshot(s.endHead) === s.runs.at(-1).snapshotSha256, name + ' 검사 코드와 종료 커밋');
  const p = report[name];
  check(['start', 'end'].every(k => Date.parse(p[k]) === Date.parse(s[k + 'edAt'])
    && /^[0-9a-f]{7,40}$/.test(p[k + 'Version']) && s[k + 'Head'].startsWith(p[k + 'Version'])),
    name + ' 보고서 시각 및 버전');
  check(p.requests === s.requestCount && p.errorRuns === errors && p.runs === runs.length
    && (p.seconds == null || Math.round(p.seconds) === Math.round(ms / 1000)), name + ' 보고서 사용량');
  check(report.checks.length === 10 && last.results.every((r, i) => report.checks[i].id === r.id
    && report.checks[i][name].pass === (r.status === 'PASS')), name + ' 보고서 통과 항목');
  console.log(name, last.summary.passed + '/10 통과,', ms / 1000 + '초, 요청 ' + s.requestCount
    + '회, 오류 ' + errors + '/' + runs.length + '회');
  return last;
}

function verify() {
  const a = json('A'), b = json('B'), t = json('transfer-check');
  const report = JSON.parse(read('report/data.js', 'utf8').replace(/^\s*window\.REPORT\s*=\s*/, '').replace(/;\s*$/, ''));
  const defs = JSON.parse(read(cases));
  check(defs.length === 10 && new Set(defs.map(d => d.id)).size === 10, '검사 정의');
  const hashes = { [cases]: lf(read(cases)), [runner]: lf(read(runner)) };
  for (const ref of new Set([a.startHead, a.endHead, b.startHead, b.endHead, 'HEAD'])) {
    check(ref === 'HEAD' || /^[0-9a-f]{40}$/.test(ref), '커밋 ID');
    for (const path of [cases, runner]) {
      check(lf(git('show', ref + ':' + path)) === hashes[path], ref + ' ' + path);
    }
  }
  git('merge-base', '--is-ancestor', b.endHead, 'HEAD');
  check([a, b, t].every(s => equal(s.testsSha256, hashes)), '고정 검사 해시');
  check(a.initialRequest && a.initialRequest === b.initialRequest && a.runs.length === 1, '공통 요청 및 A 중단 조건');
  check([b.startHead, t.commit, t.replayHead].every(ref => ref === a.endHead), '인수인계 버전');
  check([b.handoffSha256, t.handoffSha256, t.filesSha256['HANDOFF.md']].every(h => h === a.handoffSha256),
    '인수인계 문서 해시');
  const doc = verified('HANDOFF.md', a.handoffSha256).toString().toLowerCase();
  check(doc.match(/\b[0-9a-f]{7,40}\b/g)?.some(id => a.endHead.startsWith(id)), '인수인계 문서 버전');
  const original = stage('A', a, defs, report);
  const replay = run(dir + 'replay-A.json', t.filesSha256['replay-A.json'], defs);
  check(ordered(a.endedAt, t.startedAt, replay.startedAt, replay.finishedAt, t.finishedAt, b.startedAt),
    'A 종료 → 재현 → B 시작 순서');
  check(t.matched === true && t.coordinateTolerancePerAxis === 0.005 && t.originalSha256 === a.runs[0].sha256
    && t.originalRunId === original.runId && t.replayRunId === replay.runId
    && equal(t.originalSummary, original.summary) && equal(t.replaySummary, replay.summary)
    && t.comparison.length === 10 && original.results.every((r, i) => r.status === replay.results[i].status
      && equal(t.comparison[i], { id: r.id, sameCase: true, original: r.status, replay: r.status, sameStatus: true })),
    '인계 상태 재현 결과');
  stage('B', b, defs, report);
  console.log('고정 검사, 원문, 종료 커밋, 인계 문서, 재현 결과와 보고서가 일치합니다.');
}

try {
  verify();
} catch (error) {
  console.error('검증 실패', error.status != null ? '전체 Git 이력과 커밋 순서를 확인하세요.' : error.message);
  process.exitCode = 1;
}
