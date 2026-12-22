// 빌드한 정적 파일만 로컬에서 제공한다. PDF 출력도 같은 파일 경계를 쓴다.
import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(fileURLToPath(new URL('../', import.meta.url)), 'dist');
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8',
};

async function inside(path) {
  const file = await realpath(path);
  if (file !== dist && !file.startsWith(dist + sep)) throw Error('배포 경로 밖의 파일입니다.');
  return file;
}

export async function distFile(pathname) {
  const path = decodeURIComponent(pathname);
  if (!path.startsWith('/') || path.startsWith('//') || /[\\:\0]/.test(path) || path.split('/').includes('..')) {
    throw Error('잘못된 경로입니다.');
  }
  let file = await inside(join(dist, path));
  const directory = (await stat(file)).isDirectory();
  if (directory) file = await inside(join(file, 'index.html'));
  if (!(await stat(file)).isFile()) throw Error('파일을 찾지 못했습니다.');
  return { file, directory, contentType: types[extname(file).toLowerCase()] || 'application/octet-stream' };
}

async function preview() {
  const port = Number(process.argv[2] ?? process.env.PORT ?? 4174);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('포트 번호를 확인하세요.');
  await distFile('/report/').catch(() => { throw Error('먼저 node scripts/build.mjs를 실행하세요.'); });
  const server = createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    try {
      const { pathname, search } = new URL(req.url, 'http://127.0.0.1');
      const { file, directory, contentType } = await distFile(pathname);
      if (directory && !pathname.endsWith('/')) {
        res.writeHead(308, { Location: pathname + '/' + search }).end();
        return;
      }
      const body = await readFile(file);
      res.writeHead(200, {
        'Content-Type': contentType, 'Content-Length': body.length,
        'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  server.on('error', error => {
    console.error('서버를 시작할 수 없습니다.', error.code, '다른 포트를 지정해 보세요.');
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => {
    console.log('비교 보고서  http://127.0.0.1:' + server.address().port + '/report/');
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await preview().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
