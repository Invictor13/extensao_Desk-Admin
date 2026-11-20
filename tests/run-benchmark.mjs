import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve('.');
const types = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm' };
const server = createServer(async (req, res) => {
  const path = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
  if (!path.startsWith(root + sep)) return res.writeHead(404).end();
  try {
    const data = await readFile(path);
    res.setHeader('Content-Type', types[path.split('.').pop()] ?? 'application/octet-stream');
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const profile = await mkdtemp(join(tmpdir(), 'desk-bench-'));
const chrome = spawn(process.env.DESK_BENCH_CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless', '--remote-debugging-port=0', '--autoplay-policy=no-user-gesture-required',
  '--disable-background-timer-throttling', '--no-first-run', '--user-data-dir=' + profile,
  `http://127.0.0.1:${server.address().port}/tests/benchmark.html`
], { stdio: 'ignore', windowsHide: true });
chrome.on('error', error => console.error(error.message));
let socket;
try {
  let port;
  for (let i = 0; i < 50 && !port; i++) {
    await delay(200);
    port = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').then(value => value.split('\n')[0]).catch(() => null);
  }
  if (!port) throw new Error('Chrome não iniciou.');
  const tabs = await fetch(`http://127.0.0.1:${port}/json/list`).then(response => response.json());
  const tab = tabs.find(item => item.url.includes('/tests/benchmark.html'));
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    pending.get(message.id)?.(message.result?.result?.value);
    pending.delete(message.id);
    if (message.method === 'Runtime.exceptionThrown') {
      console.error(message.params.exceptionDetails.exception?.description);
    }
  };
  socket.send(JSON.stringify({ id: ++id, method: 'Runtime.enable' }));
  for (let i = 0; i < 260; i++) {
    const state = await new Promise(resolve => {
      pending.set(++id, resolve);
      socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: {
        expression: 'JSON.stringify({ done: document.documentElement.dataset.done, report: document.querySelector("#report")?.textContent })',
        returnByValue: true
      } }));
    }).then(value => JSON.parse(value ?? '{}'));
    if (state.done || i === 259) {
      console.log(state.report);
      process.exitCode = state.done && !JSON.parse(state.report).some(row => row.error) ? 0 : 1;
      break;
    }
    await delay(1000);
  }
} finally {
  socket?.close();
  chrome.kill();
  server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 }).catch(() => {});
}
