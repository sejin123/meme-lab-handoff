// node scripts/build.mjs로 준비한 보고서를 공개 경로 기준으로 인쇄한다.
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { distFile } from './preview-report.mjs';

const site = new URL('https://sejin123.github.io/meme-lab-handoff/');
const report = new URL('report/', site);
const filename = 'meme-lab-report.pdf';
await distFile('/report/evidence.js').catch(() => { throw Error('먼저 node scripts/build.mjs를 실행하세요.'); });

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true });
try {
  const context = await browser.newContext({
    serviceWorkers: 'block', locale: 'ko-KR', reducedMotion: 'reduce', offline: true,
  });
  const errors = [];
  // 외부로 요청하지 않고 상대 링크만 실제 배포 주소로 해석한다.
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== site.origin || !url.pathname.startsWith(site.pathname)) {
      return route.abort('blockedbyclient');
    }
    const path = url.pathname.slice(site.pathname.length - 1);
    try {
      const { file, contentType } = await distFile(path);
      await route.fulfill({ path: file, contentType });
    } catch {
      errors.push(path);
      await route.abort();
    }
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.emulateMedia({ media: 'print' });
  await page.goto(report.href, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    if (!document.querySelector('#load-error')?.hidden || !document.querySelector('#metrics tr')) {
      throw Error('보고서 데이터를 불러오지 못했습니다.');
    }
    await Promise.all([...document.fonts].map(font => font.load()));
    await document.fonts.ready;
    await Promise.all([...document.images].filter(image => image.src).map(image => {
      image.loading = 'eager';
      return image.decode();
    }));
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  // 여백과 쪽 번호는 보고서의 @page 규칙, 세부 내용은 beforeprint 처리를 따른다.
  const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  if (errors.length) throw Error('인쇄 자료를 확인하세요. ' + errors.join(', '));
  for (const folder of ['report/', 'dist/report/']) {
    await writeFile(new URL('../' + folder + filename, import.meta.url), pdf);
    console.log(folder + filename, pdf.length + ' bytes');
  }
} finally {
  await browser.close();
}
