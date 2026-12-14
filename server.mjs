// Deliberately incomplete baseline. Implement the contract in ../README.md.
// No external packages, auth, provider, Studio or Aivite imports.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const html = await readFile(new URL('./index.html', import.meta.url));
const server = createServer((req, res) => {
  if (req.url === '/health') { res.writeHead(200).end('ready'); return; }
  if (req.url === '/' && req.method === 'GET') {
    res.writeHead(200, {'content-type':'text/html; charset=utf-8'}).end(html); return;
  }
  res.writeHead(501, {'content-type':'application/json'}).end(JSON.stringify({error:'NOT_IMPLEMENTED'}));
});
server.listen(Number(process.env.PORT ?? 0), '127.0.0.1', () => {
  console.log('READY http://127.0.0.1:' + server.address().port);
});
process.on('SIGTERM', () => server.close(() => process.exit(0)));
