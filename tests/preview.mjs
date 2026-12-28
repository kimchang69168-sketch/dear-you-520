// Local-only integration server for the built Worker. Uses an in-memory R2 stand-in.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const src = await readFile(new URL('../dist/server/index.js', import.meta.url));
const worker = (await import('data:text/javascript;base64,' + src.toString('base64'))).default;
const objects = new Map();
const env = {
  BUCKET: {
    put: async (id, body, opts) => objects.set(id, { body, ...opts }),
    get: async (id) => objects.get(id),
    head: async (id) => objects.get(id),
    delete: async (id) => objects.delete(id),
  },
};
const server = createServer(async (req, res) => {
  try {
    const parts = [];
    for await (const buf of req) parts.push(buf);
    const request = new Request('http://' + req.headers.host + req.url, {
      method: req.method,
      headers: req.headers,
      body: parts.length ? Buffer.concat(parts) : undefined,
    });
    const response = await worker.fetch(request, env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(500);
    res.end();
  }
});
server.listen(Number(process.argv[2] ?? 5317), '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + '/');
});
