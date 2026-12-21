// node tests/history-browser.mjs [회차] — stdout에는 한 개의 JSON 결과만 쓴다.
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import cases from './history-cases.json' with { type: 'json' };

const started = Date.now();
const run = process.argv[2] || process.env.HISTORY_RUN || '1';
const report = {
  run: /^\d{1,8}$/.test(run) ? Number(run) : /^[A-Za-z][\w-]{0,31}$/.test(run) ? run : 1,
  runId: randomUUID(),
  startedAt: new Date(started).toISOString(),
  node: process.version,
  browser: null,
  results: [],
};

// 포트를 OS에 맡겨 동시에 실행해도 충돌하지 않는다. 별도 서버 프로세스가 남지 않는다.
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png',
};
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://127.0.0.1').pathname.slice(1) || 'index.html';
    if (!/^(?:index\.html|(?:js|css|assets)\/[\w./-]+)$/.test(path)) throw Error();
    const bytes = await readFile(new URL('../' + path, import.meta.url));
    res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream' });
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});

const original = '교수님: 간단한 과제입니다';
const white = '#ffffff', red = '#ff0000';
const top = [0.50, 0.13], moved = [0.60, 0.30];

// 원본 예외에는 브라우저 경로나 로컬 계정이 들어갈 수 있으므로 공개 가능한 원인만 기록한다.
function errorReason(error) {
  if (error.code === 'ERR_MODULE_NOT_FOUND') return 'playwright-core 의존성을 확인하세요.';
  if (error.name === 'TimeoutError') return '편집 화면에서 조작 또는 렌더링을 기다리다 시간이 초과됐습니다.';
  if (error.message?.includes('browserType.launch')) return 'Chrome 또는 지정한 브라우저를 실행하지 못했습니다.';
  if (error.message?.includes('strict mode violation')) return '같은 이름의 조작 대상이 여러 개입니다.';
  if (error.message?.includes('listen ')) return '로컬 검사 서버를 열지 못했습니다.';
  return '편집 화면을 확인하는 중 예외가 발생했습니다.';
}

// 실제 편집 화면에서만 조작하고 입력값, 버튼, 선택 테두리, 렌더링된 캔버스를 읽는다.
async function exercise(page, id, check) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const field = (name) => page.getByLabel(name, { exact: true });
  const undo = button('실행 취소'), redo = button('다시 실행');
  const text = field('문구'), color = field('글자 색'), size = field('글자 크기');
  const canvas = page.locator('.ed-canvas');
  const render = async () => {
    await page.locator('.ed-head-tools .ed-primary:enabled').waitFor();
    return canvas.evaluate((c) => c.toDataURL());
  };
  const initial = await render();
  const restore = async () => check('최초 캔버스와 일치', await render() === initial, true);
  const changed = async () => check('최초 캔버스와 다름', await render() !== initial, true);
  const confirm = async (value) => {
    await text.fill(value);
    await text.press('Tab');
  };
  async function history(label, canUndo, canRedo) {
    check(label + ' [취소 가능, 다시 실행 가능]', [await undo.isEnabled(), await redo.isEnabled()], [canUndo, canRedo]);
  }
  async function state(label, value, hex = white, px = 72) {
    check(label + ' [문구, 색, 크기]', [await text.inputValue(), await color.inputValue(), Number(await size.inputValue())], [value, hex, px]);
  }
  async function position(label, target) {
    const frame = await canvas.boundingBox();
    const box = await page.locator('.ed-selection').boundingBox();
    const actual = [
      (box.x + box.width / 2 - frame.x) / frame.width,
      (box.y + box.height / 2 - frame.y) / frame.height,
    ];
    check(label, actual.map((v) => +v.toFixed(4)), target, actual.every((v, i) => Math.abs(v - target[i]) <= 0.005));
  }
  async function drag(roundTrip) {
    await canvas.scrollIntoViewIfNeeded();
    const rect = await canvas.boundingBox();
    const point = ([x, y]) => page.mouse.move(rect.x + x * rect.width, rect.y + y * rect.height, { steps: 6 });
    await point(top);
    await page.mouse.down();
    await point(moved);
    await position('드래그 중 위치', moved);
    if (roundTrip) await point(top);
    await page.mouse.up();
  }
  async function branch() {
    await confirm('A');
    await confirm('B');
    await undo.click();
    await state('B 취소', 'A');
    await history('B 취소', true, true);
  }
  await state('최초 상태', original);
  switch (id) {
    case 'T01':
      await text.selectText();
      await page.keyboard.insertText('주');
      await page.keyboard.insertText('말');
      await state('연속 입력', '주말');
      check('문구 초점 유지', await text.evaluate((el) => el.matches(':focus')), true);
      await history('초점을 옮기기 전', true, false);
      if (await undo.isEnabled()) {
        await undo.click();
        await state('한 번 취소', original);
        await restore();
        await history('한 번 취소', false, true);
      }
      break;
    case 'T02':
      await color.fill(red);
      await state('색상 변경', original, red);
      await changed();
      await undo.click();
      await state('한 번 취소', original);
      await restore();
      break;
    case 'T03': {
      // Chrome 기본 슬라이더의 손잡이 지름은 16 CSS px이다.
      await size.scrollIntoViewIfNeeded();
      const box = await size.boundingBox();
      const slide = (n) => page.mouse.move(box.x + 8 + (n - 8) / (300 - 8) * (box.width - 16), box.y + box.height / 2);
      await slide(72);
      await page.mouse.down();
      await slide(84);
      const intermediate = Number(await size.inputValue());
      check('중간 크기', intermediate, '72 초과 96 미만', intermediate > 72 && intermediate < 96);
      await slide(96);
      await page.mouse.up();
      await state('크기 변경', original, white, 96);
      await changed();
      await undo.click();
      await state('한 번 취소', original);
      await restore();
      await history('한 번 취소', false, true);
      break;
    }
    case 'T04':
      await drag(false);
      await position('드래그 종료', moved);
      await changed();
      await undo.click();
      await position('한 번 취소', top);
      await restore();
      await history('한 번 취소', false, true);
      break;
    case 'T05': {
      const states = [[original], ['주말'], ['주말', red], ['주말', red, 96]];
      await confirm('주말');
      await color.fill(red);
      await size.fill('96');
      await state('세 단계 확정', ...states[3]);
      for (const i of [2, 1, 0]) {
        await undo.click();
        await state('취소 ' + (3 - i), ...states[i]);
      }
      await restore();
      await history('세 번 취소', false, true);
      for (const i of [1, 2, 3]) {
        await redo.click();
        await state('다시 실행 ' + i, ...states[i]);
      }
      await history('세 번 다시 실행', true, false);
      break;
    }
    case 'T06': {
      await branch();
      const before = await render();
      await text.press('End');
      await text.press('!');
      await state('임시 입력', 'A!');
      await text.press('Backspace');
      await text.press('Tab');
      await state('입력 원상 복귀', 'A');
      await history('입력 원상 복귀', true, true);
      check('입력 전후 화면 일치', await render() === before, true);
      await drag(true);
      await position('출발점 복귀', top);
      await state('드래그 원상 복귀', 'A');
      await history('드래그 원상 복귀', true, true);
      check('드래그 전후 화면 일치', await render() === before, true);
      if (await redo.isEnabled()) {
        await redo.click();
        await state('다시 실행', 'B');
        await undo.click();
        await state('첫 번째 취소', 'A');
        await undo.click();
        await state('두 번째 취소', original);
      }
      break;
    }
    case 'T07':
      await branch();
      await confirm('C');
      await history('새 분기', true, false);
      await canvas.focus();
      await page.keyboard.press('Control+y');
      await state('새 분기에서 Ctrl+Y', 'C');
      await undo.click();
      await state('새 분기 취소', 'A');
      break;
    case 'T08':
      await confirm('주말');
      await canvas.focus();
      for (const [key, expected] of [['Control+z', original], ['Control+Shift+z', '주말'], ['Control+z', original], ['Control+y', '주말']]) {
        await page.keyboard.press(key);
        await state(key, expected);
      }
      await history('마지막 Ctrl+Y', true, false);
      break;
    case 'T09':
      await history('최초 상태', false, false);
      await canvas.focus();
      for (const key of ['Control+z', 'Control+y', 'Control+Shift+z']) {
        await page.keyboard.press(key);
        await history(key, false, false);
        await restore();
      }
      for (const n of [1, 2]) {
        await button('가운데 정렬').click();
        await position('가운데 정렬 ' + n, [0.5, 0.5]);
      }
      await undo.click();
      await position('한 번 취소', top);
      await restore();
      await history('한 번 취소', false, true);
      break;
    case 'T10': {
      const number = (n) => String(n).padStart(2, '0');
      for (let i = 1; i <= 21; i++) await confirm(number(i));
      await state('21회 편집', '21');
      for (let i = 20; i >= 1; i--) {
        await undo.click();
        check('취소 ' + (21 - i), await text.inputValue(), number(i));
      }
      await history('20회 취소', false, true);
      for (let i = 2; i <= 21; i++) {
        await redo.click();
        check('다시 실행 ' + (i - 1), await text.inputValue(), number(i));
      }
      await history('20회 다시 실행', true, false);
      break;
    }
    default:
      throw Error('등록되지 않은 검사 ' + id);
  }
}

async function test(browser, spec, setupError) {
  const begin = Date.now(), observed = [], errors = [];
  const check = (label, actual, expected, ok = JSON.stringify(actual) === JSON.stringify(expected)) => {
    observed.push({ label, actual, expected, ok });
    if (!ok) errors.push(label + ' 기대 ' + JSON.stringify(expected) + ', 실제 ' + JSON.stringify(actual));
  };
  let context;
  try {
    if (setupError) throw setupError;
    context = await browser.newContext({ viewport: { width: 1440, height: 1100 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.setDefaultTimeout(4500);
    page.on('pageerror', () => errors.push('페이지 스크립트에서 예외가 발생했습니다.'));
    await page.goto('http://127.0.0.1:' + server.address().port + '/#editor');
    await exercise(page, spec.id, check);
  } catch (error) {
    errors.push(errorReason(error));
  } finally {
    await context?.close().catch(() => errors.push('검사 창을 닫지 못했습니다.'));
  }
  const status = errors.length ? 'FAIL' : 'PASS';
  report.results.push({ ...spec, status, reason: errors.join(' / ') || null, observed, durationMs: Date.now() - begin });
}

let browser, setupError;
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { chromium } = await import('playwright-core');
  const channel = process.env.CHROME_CHANNEL || 'chrome';
  browser = await chromium.launch({ channel, headless: true });
  report.browser = channel + ' ' + browser.version();
} catch (error) {
  setupError = error;
}
try {
  for (const spec of cases) await test(browser, spec, setupError);
} finally {
  try {
    await browser?.close();
  } catch {
    report.error = '브라우저를 종료하지 못했습니다.';
  } finally {
    if (server.listening) await new Promise((resolve) => server.close(resolve));
  }
}
const total = report.results.length;
const passed = report.results.filter((r) => r.status === 'PASS').length;
report.summary = { total, passed, failed: total - passed };
report.finishedAt = new Date().toISOString();
report.durationMs = Date.now() - started;
console.log(JSON.stringify(report));
if (report.error || passed !== total || total !== 10) process.exitCode = 1;
