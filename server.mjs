#!/usr/bin/env node
// Zero-dependency static server + local data editor API for ORBITAL PURGE.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAllContent, validateContentId, writeContent, validateAll, buildContent } from './tools/content-lib.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4180);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8',
};
let contentVersion = 1;

function sendJson(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(value));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) { reject(Object.assign(new Error('body too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleContentApi(req, res, pathname) {
  if (req.method === 'GET' && pathname === '/api/content/version') {
    sendJson(res, 200, { version: contentVersion });
    return true;
  }
  if (req.method === 'GET' && pathname === '/api/content') {
    try { sendJson(res, 200, { version: contentVersion, files: loadAllContent(), validation: validateAll() }); }
    catch (error) { sendJson(res, 500, { ok: false, errors: [error.message] }); }
    return true;
  }
  if (req.method === 'POST' && pathname === '/api/content/validate') {
    try {
      const body = JSON.parse(await readBody(req));
      const errors = validateContentId(body.id, body.data);
      sendJson(res, 200, { ok: errors.length === 0, errors });
    } catch (error) { sendJson(res, 400, { ok: false, errors: [error.message] }); }
    return true;
  }
  if (req.method === 'PUT' && pathname.startsWith('/api/content/')) {
    try {
      const id = decodeURIComponent(pathname.slice('/api/content/'.length));
      let data;
      try { data = JSON.parse(await readBody(req)); }
      catch (error) { sendJson(res, 400, { ok: false, errors: [`invalid JSON: ${error.message}`] }); return true; }
      const result = writeContent(id, data);
      if (!result.ok) { sendJson(res, 422, { ok: false, errors: result.errors }); return true; }
      buildContent({ silent: true });
      contentVersion++;
      sendJson(res, 200, { ok: true, version: contentVersion, files: loadAllContent(), validation: validateAll() });
    } catch (error) { sendJson(res, 400, { ok: false, errors: [error.message] }); }
    return true;
  }
  if (req.method === 'POST' && pathname === '/api/content/rebuild') {
    try { const result = buildContent({ silent: true }); contentVersion++; sendJson(res, 200, { ok: true, version: contentVersion, changed: result.changed }); }
    catch (error) { sendJson(res, 422, { ok: false, errors: [error.message] }); }
    return true;
  }
  return false;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.startsWith('/api/content')) {
      if (await handleContentApi(req, res, pathname)) return;
      sendJson(res, 404, { ok: false, errors: ['unknown content API route'] });
      return;
    }
    if (pathname === '/') pathname = '/index.html';
    if (pathname === '/editor') pathname = '/editor.html';
    if (pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ status: 'ok', service: 'orbital-purge-local', contentVersion }));
      return;
    }
    const file = path.resolve(ROOT, '.' + pathname);
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end('Forbidden'); return; }
    fs.stat(file, (err, stat) => {
      if (err || !stat.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); return; }
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, {
        'Content-Type': TYPES[ext] || 'application/octet-stream', 'Content-Length': stat.size,
        'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff',
      });
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(file).pipe(res);
    });
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal error: ' + error.message);
  }
});
server.listen(PORT, HOST, () => console.log(`ORBITAL PURGE running at http://${HOST}:${PORT} (editor: /editor.html)`));
