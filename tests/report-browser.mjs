// node tests/report-browser.mjs [--live] · 보고서 화면만 검사한다. 실험 회차에 포함하지 않는다.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { distFile } from '../scripts/preview-report.mjs';

const args = process.argv.slice(2);
assert(!args.length || (args.length === 1 && args[0] === '--live'), 'node tests/report-browser.mjs [--live]');
const live = args.includes('--live');
const site = new URL('https://sejin123.github.io/meme-lab-handoff/');
const report = new URL('report/', site).href;
const errors = [];

async function openReport(browser, mobile = false) {
  const context = await browser.newContext({
    locale: 'ko-KR', reducedMotion: 'reduce', serviceWorkers: 'block', offline: !live,
    isMobile: mobile, hasTouch: mobile,
    viewport: mobile ? { width: 360, height: 800 } : { width: 1440, height: 1000 },
  });
  context.setDefaultTimeout(live ? 20000 : 10000);
  context.on('page', p => p.on('pageerror', e => errors.push(e.message)));
  await context.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() !== 'GET' || url.origin !== site.origin || !url.pathname.startsWith(site.pathname)) {
      return route.abort('blockedbyclient');
    }
    if (live) return route.continue();
    try {
      const { file, contentType } = await distFile(url.pathname.slice(site.pathname.length - 1));
      return route.fulfill({ path: file, contentType });
    } catch {
      errors.push(url.pathname);
      return route.fulfill({ status: 404 });
    }
  });
  const page = await context.newPage();
  assert.equal((await page.goto(report)).status(), 200);
  await page.locator('#metrics tr').first().waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  return page;
}

async function reportChecks(page) {
  const texts = selector => page.locator(selector).allTextContents();
  assert.deepEqual(await texts('#trajectory .rate strong'), ['50%', '80%', '100%']);
  assert.deepEqual((await texts('#metrics td')).map(t => t.replace(/\s/g, '')),
    ['2분22초', '3분20초', '1회', '1회', '1회', '0회', '8/10개', '10/10개']);
  assert.match(await page.locator('#timeline-date').innerText(), /2026\.12\.21.*한국 표준시/);
  assert.deepEqual(await texts('#timeline time'), ['22:17:40.830', '22:20:02.616', '22:21:28.598', '22:24:48.291']);
  assert.deepEqual(await texts('#timeline .precise'), ['141.786초', '199.693초']);
  for (let i = 0; i < 4; ++i) {
    await page.locator('#timeline .moment').nth(i).click();
    assert.equal(await page.locator('#milestones .moment-info:visible').getAttribute('id'), 'moment-' + i);
  }
  assert.deepEqual(await texts('#proof-summary b'), ['일치', '일치', '10 / 10건 일치']);
  assert.equal(await page.locator('#handoff > details').count(), 7);

  const all = Array.from({ length: 10 }, (_, i) => 'T' + String(i + 1).padStart(2, '0'));
  const fail = ['T01', 'T06'], baseline = [...fail, 'T08', 'T09', 'T10'];
  const pass = all.filter(id => !baseline.includes(id));
  for (const [key, ids] of Object.entries({ fail, baseline, pass, all })) {
    const filter = page.locator('[data-filter="' + key + '"]');
    await filter.click();
    assert.equal(await filter.getAttribute('aria-pressed'), 'true', key);
    assert.deepEqual(await page.locator('#cases > .case:visible').evaluateAll(rows => rows.map(r => r.id)), ids, key);
  }
  await page.locator('#expand').click();
  assert.equal(await page.locator('#cases > details[open]').count(), 10);
  assert.equal(await page.locator('#cases .actual dd:visible').count(), 30);
  assert.deepEqual(await page.locator('#cases .fix:visible').evaluateAll(items => items.map(i => i.closest('details').id)), baseline);
  for (const side of ['before', 'after']) {
    const excerpts = page.locator('#cases .diff .' + side);
    const links = await excerpts.locator('a').evaluateAll(items => items.map(i => i.href));
    assert.equal(links.length, 5);
    for (const href of links) assert.match(href, /\/blob\/[a-f0-9]{40}\/js\/editor\.js#L\d+/);
    assert((await excerpts.locator('pre:visible').allTextContents()).filter(t => t.trim()).length === 5);
  }

  const pdf = page.locator('a.pdf');
  assert.equal(await pdf.evaluate(a => a.href), report + 'meme-lab-report.pdf');
  const response = await pdf.evaluate(async a => {
    const r = await fetch(a.href, { redirect: 'error' });
    return [r.status, r.headers.get('content-type')?.split(';')[0], await (await r.blob()).slice(0, 5).text()];
  });
  assert.deepEqual(response, [200, 'application/pdf', '%PDF-']);
}

async function demo(page, id) {
  const choice = page.locator('[data-version="' + id + '"]');
  const next = page.locator('[data-next]');
  await choice.click();
  await page.locator('[data-next]:enabled').waitFor();
  assert.equal(await choice.getAttribute('aria-pressed'), 'true');
  const frame = page.frameLocator('.lab-screen iframe');
  await frame.locator('.ed-canvas').waitFor();
  const field = frame.locator('textarea').first();
  const initial = '교수님: 간단한 과제입니다';
  const scenes = [
    [['주', '주말', id === 'b' ? initial : '주말'], id === 'b' ? /처음 자막/ : /‘주말’이 남/],
    [['주말', initial, id === 'baseline' ? initial : '주말'], id === 'baseline' ? /반응하지/ : /‘주말’이 다시/],
    [['A', 'A!', 'A', id === 'b' ? 'B' : 'A'], id === 'b' ? /‘B’가 복원/ : /‘A’가 남/],
  ];
  for (const [n, [values, result]] of scenes.entries()) {
    await page.locator('[data-scene="' + n + '"]').click();
    assert.equal(await field.inputValue(), initial);
    for (const value of values) {
      await next.click();
      assert.equal(await field.inputValue(), value, id + ' 시연 ' + (n + 1));
    }
    assert(await next.isDisabled());
    assert.match(await page.locator('.lab-status.lab-result').innerText(), result);
  }

  const link = page.locator('.lab-version:has([data-version="' + id + '"]) a');
  const target = new URL('versions/' + id + '/index.html#editor', site).href;
  assert.equal(await link.evaluate(a => a.href), target);
  const [editor] = await Promise.all([page.context().waitForEvent('page'), link.click()]);
  await editor.waitForURL(target);
  await editor.locator('.ed-canvas').waitFor();
  await editor.locator('.lab-return a').click();
  await editor.waitForURL(report + 'index.html#lab');
  await editor.locator('#version-lab [data-version]').first().waitFor();
  await editor.close();
}

async function mobileChecks(page) {
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  assert(await fits(), '모바일 기본 화면 너비');
  const menu = page.locator('#menu');
  await menu.click();
  assert.equal(await menu.getAttribute('aria-expanded'), 'true');
  await page.locator('#sections.open a[href="#checks"]').click();
  await page.waitForURL(report + '#checks');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  await page.locator('#expand').click();
  assert(await fits(), '모바일 검사 펼침 화면 너비');
}

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true });
try {
  const page = await openReport(browser);
  await reportChecks(page);
  for (const id of ['baseline', 'a', 'b']) await demo(page, id);
  await mobileChecks(await openReport(browser, true));
  assert.deepEqual(errors, [], '보고서 리소스 및 자바스크립트 오류');
  console.log(live ? report : 'dist/', '보고서 지표·검사·인계·PDF, 시연 9개, 편집기 3개, 모바일 확인 완료');
} finally {
  await browser.close();
}
