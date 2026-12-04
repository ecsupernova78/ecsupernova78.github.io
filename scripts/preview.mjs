import http from 'node:http';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { watch } from 'node:fs';
import { build } from './build.mjs';
import { root, output } from './site.mjs';

await build();
const port = Number(process.env.PORT || 4173);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.woff2': 'font/woff2'
};
const server = http.createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405); response.end(); return; }
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    let filename = path.resolve(output, `.${pathname}`);
    if (filename !== output && !filename.startsWith(output + path.sep)) { response.writeHead(403); response.end(); return; }
    if ((await stat(filename)).isDirectory()) filename = path.join(filename, 'index.html');
    const data = await readFile(filename);
    response.writeHead(200, { 'Content-Type': types[path.extname(filename)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    response.end(request.method === 'HEAD' ? undefined : data);
  } catch (error) {
    if (error instanceof URIError) { response.writeHead(400); response.end(); return; }
    response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(request.method === 'HEAD' ? undefined : await readFile(path.join(output, '404.html')));
  }
});
server.on('error', error => { console.error(error.message); process.exitCode = 1; watchers.forEach(watcher => watcher.close()); });
server.listen(port, '127.0.0.1', () => console.log(`Local: http://127.0.0.1:${port}\nEdit content/profile.json or assets, then refresh the browser. Ctrl+C to stop.`));

let timer;
let pending = Promise.resolve();
const watchers = ['content', 'assets'].map(directory => watch(path.join(root, directory), { recursive: true }, () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    pending = pending.then(() => build()).then(() => console.log('Updated preview.')).catch(error => console.error(error.message));
  }, 160);
}));
process.on('SIGINT', () => { watchers.forEach(watcher => watcher.close()); server.close(() => process.exit(0)); });
