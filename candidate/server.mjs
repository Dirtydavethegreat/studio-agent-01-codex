import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const directory = process.env.STORE_DIR || join(homedir(), '.synthetic-planner');
mkdirSync(directory, { recursive: true });
const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');

function readTasks(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function parseBody(req) {
  let raw = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1024 * 1024) return null;
  }
  try {
    const body = JSON.parse(raw || '{}');
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

async function handle(req, res) {
  const { method, url } = req;
  const user = req.headers['x-synthetic-user'];
  res.setHeader('Cache-Control', 'no-store');
  if (method === 'GET' && url === '/health') return res.end('ready');
  if (method === 'GET' && url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(html.replace('USER_PARTITION', user === 'B' ? 'B' : 'A'));
  }

  function send(status, data) {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  }
  const missing = () => send(404, { error: 'Task not found.' });
  const route = /^\/api\/tasks(?:\/([\w-]{1,100})(?:\/(complete|reopen))?)?$/.exec(url);
  if (!route) return missing();
  if (user !== 'A' && user !== 'B') return send(400, { error: 'Select a synthetic user.' });

  const [, id, action] = route;
  const body = method === 'GET' ? null : await parseBody(req);
  // Keep the entire read-modify-rename synchronous in this single-process server.
  const file = join(directory, user + '.json');
  const tasks = readTasks(file);
  let task = tasks.find(item => item.id === id);
  if (id && !task) return missing();

  if (method === 'GET' && !action) return send(200, id ? { task } : { tasks });
  if (method === 'POST' && action) {
    if (!body || Object.keys(body).length) return send(400, { error: 'Expected an empty object.' });
    const status = action === 'complete' ? 'DONE' : 'OPEN';
    if (task.status === status) return send(409, { error: 'Task already in that state.' });
    task.status = status;
  } else if ((!id && method === 'POST') || (id && !action && method === 'PATCH')) {
    if (typeof body?.title !== 'string' || !body.title.trim() || Object.keys(body).length !== 1) {
      return send(400, { error: 'Enter a nonblank task title only.' });
    }
    if (id) task.title = body.title;
    else {
      task = { id: randomUUID(), title: body.title, status: 'OPEN' };
      tasks.push(task);
    }
  } else return missing();

  writeFileSync(file + '.tmp', JSON.stringify(tasks), { flush: true, mode: 0o600 });
  renameSync(file + '.tmp', file);
  send(id ? 200 : 201, { task });
}

const server = createServer((req, res) => {
  handle(req, res).catch(() => {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unable to access tasks.' }));
  });
});
server.listen(Number(process.env.PORT ?? 0), '127.0.0.1', () => {
  console.log('READY http://127.0.0.1:' + server.address().port);
});
process.on('SIGTERM', () => server.close(() => process.exit(0)));
