import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const [command, stage] = process.argv.slice(2);
const records = 'experiment/records';
const statePath = `${records}/${stage}.json`;
const cases = 'tests/history-cases.json';
const runner = 'tests/history-browser.mjs';
const prompt = 'MEME LAB AI의 실행 취소·다시 실행을 개선하세요. 실제 변경만 최근 20단계로 기록하고, 연속 조작을 한 단계로 묶고, 입력 중 취소와 Ctrl+Y를 지원하세요. 고정 검사 10개를 그대로 실행하고 결과를 남기세요.';
const limits = { minutes: 40, requests: 10 };
const now = () => new Date().toISOString();
const sha = data => createHash('sha256').update(data).digest('hex');
const textSha = data => sha(data.toString().replace(/\r\n?/g, '\n'));
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
function check(ok, message) {
  if (!ok) throw new Error(message);
}

function fixedTests(head) {
  const hashes = {};
  for (const path of [cases, runner]) {
    hashes[path] = textSha(readFileSync(path));
    check(hashes[path] === textSha(git('show', head + ':' + path)), path + ' 파일과 커밋이 다릅니다.');
  }
  return hashes;
}

// Compare working files even when the tested changes were committed after the run.
function snapshot() {
  const files = git('ls-files', '-z').split('\0').filter(Boolean);
  check(!files.some(path => path === 'HANDOFF.md' || path.startsWith(records + '/')),
    '인계 문서와 기록은 코드 커밋에서 분리하세요.');
  return sha(JSON.stringify(files.map(path => {
    const bytes = readFileSync(path);
    return [path, bytes.includes(0) ? sha(bytes) : textSha(bytes)];
  })));
}

function handoff(head) {
  check(existsSync('HANDOFF.md'), '저장소 최상위에 HANDOFF.md가 필요합니다.');
  const bytes = readFileSync('HANDOFF.md');
  const ids = bytes.toString().toLowerCase().match(/\b[0-9a-f]{7,40}\b/g) || [];
  check(ids.some(id => head.startsWith(id)), 'HANDOFF.md에 A 종료 커밋 ID를 명시하세요.');
  return sha(bytes);
}

function verifyRuns(session) {
  for (const run of session.runs) {
    check(sha(readFileSync(run.file)) === run.sha256, '기존 검사 기록이 변경되었습니다.');
  }
}

function verifySameTests(actual, session) {
  check([cases, runner].every(path => actual[path] === session.testsSha256[path]),
    '시작 시 고정한 검사와 다릅니다.');
}

function start(head, hashes) {
  check(!existsSync(statePath), '이미 시작한 단계입니다.');
  if (stage === 'B') {
    const a = read(records + '/A.json');
    check(a.endedAt && a.endHead === head, 'A 종료 커밋에서 B를 시작하세요.');
    verifyRuns(a);
    verifySameTests(hashes, a);
    check(handoff(head) === a.handoffSha256, 'A가 남긴 인계 문서와 다릅니다.');
  }
  const startedAt = now();
  return {
    stage, startedAt, startHead: head, initialRequest: prompt, limits,
    testsSha256: hashes, requestTimes: [startedAt], runs: [],
    ...(stage === 'B' && { handoffSha256: handoff(head) }),
  };
}

function runTests(session, head) {
  const number = session.runs.length + 1;
  const file = records + '/' + stage + '-run-' + number + '.json';
  check(!existsSync(file), '같은 번호의 검사 원문이 이미 있습니다.');
  const before = snapshot();
  const { stdout, status, error } = spawnSync(process.execPath, [runner, String(number)], {
    stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 16 * 1024 * 1024,
  });
  check(!error && status !== null, '검사 프로세스가 중단되었습니다.');
  check(!/\b[A-Za-z]:[\\/]|\/(?:home|Users)\/|file:\/\/\//i.test(stdout.toString()),
    '검사 원문에 기기 경로가 있어 저장하지 않았습니다.');
  const result = JSON.parse(stdout);
  const { run, runId, results, summary } = result;
  const definitions = read(cases);
  check(run === number && runId && !session.runs.some(entry => entry.runId === runId),
    '검사 회차 또는 식별자가 잘못되었습니다.');
  check(definitions.length === 10 && results.length === 10 && definitions.every(test =>
    results.some(item => ['id', 'title', 'input', 'expected'].every(key => item[key] === test[key])
      && ['PASS', 'FAIL'].includes(item.status))), '고정 검사 10개의 결과가 필요합니다.');
  const failed = results.filter(item => item.status === 'FAIL').length;
  check(summary.total === 10 && summary.failed === failed && summary.passed === 10 - failed
    && (failed === 0) === (status === 0), '검사 결과와 집계 또는 종료 코드가 다릅니다.');
  check(before === snapshot() && head === git('rev-parse', 'HEAD').trim(), '검사 중 코드가 변경되었습니다.');
  writeFileSync(file, stdout, { flag: 'wx' });
  session.runs.push({ run, runId, file, sha256: sha(stdout), head, snapshotSha256: before, summary });
  process.stdout.write(stdout);
  process.exitCode = status;
}

function end(session, head) {
  const last = session.runs.at(-1);
  check(last, '종료 전 검사를 실행하세요.');
  git('merge-base', '--is-ancestor', session.startHead, head);
  check(git('diff', '--name-only', session.startHead, head, '--', 'js', 'css', 'index.html', 'sw.js').trim(),
    '변경한 편집기 코드를 커밋하세요.');
  check(snapshot() === last.snapshotSha256, '마지막 검사 후 파일이 변경되었습니다. 다시 검사하세요.');
  if (stage === 'A') session.handoffSha256 = handoff(head);
  Object.assign(session, {
    endedAt: now(), endHead: head, lastResult: last.summary, complete: last.summary.passed === 10,
  });
}

function main() {
  const head = git('rev-parse', 'HEAD').trim();
  const hashes = fixedTests(head);
  if (command === 'start' || command === 'end') {
    check(!git('diff', '--name-only', 'HEAD').trim(), '커밋되지 않은 변경이 있습니다.');
    snapshot();
  }
  const session = command === 'start' ? start(head, hashes) : read(statePath);
  check(!session.endedAt, '이미 종료한 단계입니다.');
  verifySameTests(hashes, session);
  verifyRuns(session);
  if (stage === 'B') {
    check(handoff(session.startHead) === session.handoffSha256, '인계 문서가 변경되었습니다.');
  }
  if (command === 'request') session.requestTimes.push(now());
  if (command === 'run') runTests(session, head);
  if (command === 'end') end(session, head);

  const elapsedMs = Date.parse(session.endedAt || now()) - Date.parse(session.startedAt);
  const requestCount = session.requestTimes.length;
  const failedRuns = session.runs.filter(entry => entry.summary.failed > 0).length;
  const overLimit = elapsedMs > limits.minutes * 60000 || requestCount > limits.requests;
  Object.assign(session, { elapsedMs, requestCount, failedRuns, overLimit });
  const temp = statePath + '.tmp';
  writeFileSync(temp, JSON.stringify(session, null, 2) + '\n');
  renameSync(temp, statePath);
  console.error(stage, command, { head, elapsedMs, requestCount, runs: session.runs.length, failedRuns, overLimit });
}

let lock;
try {
  check(process.argv.length === 4 && ['start', 'request', 'run', 'end'].includes(command)
    && ['A', 'B'].includes(stage), 'node experiment/session.mjs <start|request|run|end> <A|B>');
  mkdirSync(records, { recursive: true });
  lock = openSync(records + '/.lock', 'wx');
  main();
} catch (error) {
  const message = error.code === 'EEXIST' ? '다른 기록 작업이 진행 중입니다.'
    : error.code === 'ENOENT' ? '필요한 파일이나 시작 기록을 찾을 수 없습니다.'
    : error.status != null ? '커밋 상태와 고정 검사 파일을 확인하세요.'
    : error instanceof SyntaxError ? '검사 또는 기록 JSON을 읽을 수 없습니다.' : error.message;
  console.error(message);
  process.exitCode = 2;
} finally {
  if (lock !== undefined) {
    closeSync(lock);
    unlinkSync(records + '/.lock');
  }
}
