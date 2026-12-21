import { cp, lstat, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const site = 'meme-history-05';

// 다른 프로젝트와 같은 출처에서 동작한다. 키 또는 캐시 정리 코드가 바뀌면 공개 전에 중단한다.
async function isolate(file, from, to, count = 1) {
  const source = await readFile(join(root, file), 'utf8');
  if (source.split(from).length !== count + 1) throw Error(file + '의 격리 설정을 확인하세요.');
  return source.replaceAll(from, to);
}

const overrides = {
  'js/config.js': "export const WORKER_URL = '';\n",
  'js/storage.js': await isolate('js/storage.js', "const DB_NAME = 'meme-lab-ai'", "const DB_NAME = '" + site + "'"),
  'js/ui.js': await isolate('js/ui.js', "'meme-lab:'", "'" + site + ":'", 2),
  'sw.js': await isolate('sw.js', 'meme-lab-static-', site + '-static-', 2),
  'js/app.js': await isolate('js/app.js', "$('source').value = loadPreference('source', 'auto');", [
    "$('source').value = 'rules';",
    "$('source').disabled = true;",
    "$('visual-mode').hidden = true;",
  ].join('\n')),
};

// 이전 배포 파일이 남지 않도록 이 프로젝트의 dist 디렉터리만 새로 만든다.
await readFile(join(root, 'report/index.html'));
await mkdir(dist, { recursive: true });
if (await realpath(dist) !== dist) throw Error('dist 경로를 확인하세요.');
await rm(dist, { recursive: true });
await mkdir(dist);
async function publicFile(path) {
  if (basename(path).startsWith('.') || /^test(desktop|mobile)\.png$/i.test(basename(path))) return false;
  if ((await lstat(path)).isSymbolicLink()) throw Error('공개 파일에는 심볼릭 링크를 사용할 수 없습니다.');
  return true;
}
for (const file of ['index.html', 'css', 'js', 'assets', 'sw.js', 'examples', 'report']) {
  await cp(join(root, file), join(dist, file), { recursive: true, filter: publicFile });
}
for (const [file, content] of Object.entries(overrides)) await writeFile(join(dist, file), content);
await writeFile(join(dist, '.nojekyll'), '');
console.log('dist/에 기기 내 편집기와 report/ 비교 보고서를 준비했습니다.');
