#!/usr/bin/env node
// Real-browser validation for the content workbench, editor API and local hot reload.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CdpClient } from './cdp-client.mjs';
import { WAVES_PATH } from '../tools/content-lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.EDITOR_E2E_HTTP_PORT || 4194);
const CDP_PORT = Number(process.env.EDITOR_E2E_CDP_PORT || 9386);
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.error('No Chrome/Edge executable found. Set CHROME_PATH.'); process.exit(2); }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'orbital-purge-editor-e2e-'));
const original = fs.readFileSync(WAVES_PATH, 'utf8');
let server = null, chrome = null, client = null;

async function main() {
  server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' }, stdio: 'ignore' });
  let healthy = false;
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok) { healthy = true; break; } } catch {} await sleep(100); }
  assert.ok(healthy, 'local server did not start');
  chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP_PORT}`, '--remote-allow-origins=*', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--force-device-scale-factor=1', '--window-size=1440,900', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  client = await CdpClient.attach(CDP_PORT);
  await client.init();
  const errors = [];
  client.on('Runtime.exceptionThrown', (e) => errors.push('EXCEPTION: ' + (e.exceptionDetails.exception?.description || e.exceptionDetails.text)));
  client.on('Runtime.consoleAPICalled', (e) => { if (e.type === 'error') errors.push('CONSOLE: ' + e.args.map((a) => a.value ?? a.description).join(' ')); });

  await client.navigate(`http://127.0.0.1:${PORT}/editor.html`);
  await client.waitFor('document.querySelectorAll(".file").length >= 2 && state.files.length >= 2', { label: 'editor loaded', timeout: 15000 });
  const ui = await client.evaluate('({files:state.files.map(f=>f.id), title:document.querySelector("h1").textContent, version:document.querySelector("#version").textContent})');
  assert.deepEqual(ui.files, ['waves', 'weapons', 'level:convoy-run', 'level:example-drill', 'level:signal-siege']);
  assert.match(ui.title, /CONTENT WORKBENCH/);
  await sleep(250);
  await client.screenshot(path.join(ROOT, 'captures', 'content-workbench.png'));
  await client.evaluate("[...document.querySelectorAll('.file')].find(b=>b.innerText.includes('example-drill')).click(); true");
  await client.waitFor("state.current === 'level:example-drill' && document.getElementById('preview-wrap').classList.contains('visible')", { label: 'level map preview visible' });
  await sleep(180);
  const previewInfo = await client.evaluate("(() => { const c=document.getElementById('map-preview'), d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let lit=0; for (let i=0;i<d.length;i+=4) if (d[i]+d[i+1]+d[i+2] > 60) lit++; return {meta:document.getElementById('preview-meta').innerText,lit,w:c.width,h:c.height}; })()");
  assert.equal(previewInfo.w, 720); assert.equal(previewInfo.h, 480);
  assert.match(previewInfo.meta, /Arena Drill \(draft\)/); assert.match(previewInfo.meta, /2 terrain zone\(s\)/); assert.match(previewInfo.meta, /2 hold zone\(s\)|0 hold zone\(s\)|1 hold zone\(s\)/);
  assert.ok(previewInfo.lit > 5000, 'map preview canvas actually painted terrain/zones/objects');
  await client.screenshot(path.join(ROOT, 'captures', 'content-workbench-map.png'));
  const dragPt = await client.evaluate("(() => { const cv=document.getElementById('map-preview'), r=cv.getBoundingClientRect(), v=state.previewView, o=JSON.parse(document.getElementById('editor').value).dynamicObjects[0]; const px=o.x*v.scale+v.ox, py=o.y*v.scale+v.oy; return {x:r.left+px*r.width/v.W,y:r.top+py*r.height/v.H,origX:o.x,origY:o.y}; })()");
  await client.mouseMove(dragPt.x, dragPt.y);
  await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: dragPt.x, y: dragPt.y, button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 4; i++) { await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: dragPt.x + i * 5, y: dragPt.y + i * 3, button: 'left', buttons: 1 }); await sleep(35); }
  await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: dragPt.x + 20, y: dragPt.y + 12, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(180);
  const moved = await client.evaluate("(() => { const d=JSON.parse(document.getElementById('editor').value); return {x:d.dynamicObjects[0].x,y:d.dynamicObjects[0].y,dirty:state.dirty,status:document.getElementById('status').innerText}; })()");
  assert.ok(moved.x > dragPt.origX || moved.y > dragPt.origY, 'dragging orange object marker updates authored JSON coordinates');
  assert.equal(moved.dirty, true); assert.match(moved.status, /unsaved/i);
  await client.screenshot(path.join(ROOT, 'captures', 'content-workbench-drag.png'));
  await client.evaluate("document.getElementById('reload').click(); true");
  await client.waitFor(`!state.dirty && state.current === 'level:example-drill' && JSON.parse(document.getElementById('editor').value).dynamicObjects[0].x === ${dragPt.origX}`, { label: 'reload restored dragged draft from disk', timeout: 10000 });
  assert.equal(await client.evaluate('JSON.parse(document.getElementById(\'editor\').value).dynamicObjects[0].y'), dragPt.origY, 'drag not saved by default reload');
  const dragCanvasPoint = async (pt, dx, dy) => {
    await client.mouseMove(pt.x, pt.y);
    await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', buttons: 1, clickCount: 1 });
    for (let i = 1; i <= 4; i++) { await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x + dx * i / 4, y: pt.y + dy * i / 4, button: 'left', buttons: 1 }); await sleep(35); }
    await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x + dx, y: pt.y + dy, button: 'left', buttons: 0, clickCount: 1 });
    await sleep(180);
  };
  const terrainPt = await client.evaluate("(() => { const cv=document.getElementById('map-preview'), r=cv.getBoundingClientRect(), v=state.previewView, z=JSON.parse(document.getElementById('editor').value).terrain[0]; const px=(z.x+z.w*0.5)*v.scale+v.ox, py=(z.y+z.h*0.5)*v.scale+v.oy; return {x:r.left+px*r.width/v.W,y:r.top+py*r.height/v.H,origX:z.x,origY:z.y,w:z.w,h:z.h}; })()");
  await dragCanvasPoint(terrainPt, 20, 12);
  const movedTerrain = await client.evaluate("(() => { const z=JSON.parse(document.getElementById('editor').value).terrain[0]; return {x:z.x,y:z.y,w:z.w,h:z.h,dirty:state.dirty}; })()");
  assert.ok(movedTerrain.x > terrainPt.origX && movedTerrain.y > terrainPt.origY, 'dragging a terrain rectangle moves its authored x/y');
  assert.equal(movedTerrain.w, terrainPt.w); assert.equal(movedTerrain.h, terrainPt.h); assert.equal(movedTerrain.dirty, true);
  await client.evaluate("document.getElementById('reload').click(); true");
  await client.waitFor(`!state.dirty && JSON.parse(document.getElementById('editor').value).terrain[0].x === ${terrainPt.origX}`, { label: 'reload restored terrain move', timeout: 10000 });
  const cornerPt = await client.evaluate("(() => { const cv=document.getElementById('map-preview'), r=cv.getBoundingClientRect(), v=state.previewView, z=JSON.parse(document.getElementById('editor').value).terrain[0]; const px=(z.x+z.w)*v.scale+v.ox, py=(z.y+z.h)*v.scale+v.oy; return {x:r.left+px*r.width/v.W,y:r.top+py*r.height/v.H,w:z.w,h:z.h}; })()");
  await dragCanvasPoint(cornerPt, 18, 12);
  const resizedTerrain = await client.evaluate("(() => { const z=JSON.parse(document.getElementById('editor').value).terrain[0]; return {x:z.x,y:z.y,w:z.w,h:z.h,dirty:state.dirty}; })()");
  assert.ok(resizedTerrain.w > cornerPt.w, 'corner handle widens terrain rectangle');
  assert.ok(resizedTerrain.h > cornerPt.h, 'corner handle heightens terrain rectangle');
  await client.screenshot(path.join(ROOT, 'captures', 'content-workbench-terrain.png'));
  await client.evaluate("document.getElementById('reload').click(); true");
  await client.waitFor(`!state.dirty && JSON.parse(document.getElementById('editor').value).terrain[0].w === ${terrainPt.w} && JSON.parse(document.getElementById('editor').value).terrain[0].h === ${terrainPt.h}`, { label: 'reload restored terrain resize', timeout: 10000 });

  // Bad content must be rejected without bumping version.
  const bad = JSON.parse(original); bad.layouts['bleeding-seam'].countMax = 0;
  const reject = await fetch(`http://127.0.0.1:${PORT}/api/content/waves`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(bad) });
  const rejected = await reject.json();
  assert.equal(reject.status, 422); assert.equal(rejected.ok, false); assert.ok(rejected.errors.some((e) => e.includes('countMax')));
  const afterReject = await (await fetch(`http://127.0.0.1:${PORT}/api/content/version`)).json();
  assert.equal(afterReject.version, 1, 'invalid save did not change content version');

  await client.navigate(`http://127.0.0.1:${PORT}/?seed=12345`);
  await client.waitFor('window.__ORBITAL_PURGE__ && document.readyState === "complete"', { label: 'game boot', timeout: 20000 });
  await sleep(500);
  assert.equal(await client.evaluate('__ORBITAL_PURGE__.state.game.world.wavePlan.countMax'), 11);
  await client.evaluate('window.__editorBeforeReload = 1; true');

  // Save edited JSON through the same API the workbench uses.
  const edited = JSON.parse(original); edited.layouts['bleeding-seam'].countMax = 12;
  const saved = await fetch(`http://127.0.0.1:${PORT}/api/content/waves`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(edited) });
  assert.equal(saved.status, 200);
  await client.waitFor('window.__ORBITAL_PURGE__ && typeof window.__editorBeforeReload === "undefined" && document.readyState === "complete"', { label: 'hot reload after save', timeout: 15000 });
  await sleep(450);
  assert.equal(await client.evaluate('__ORBITAL_PURGE__.state.game.world.wavePlan.countMax'), 12, 'runtime wave plan reflects edited JSON after hot reload');

  // Restore the original data and confirm the second hot reload.
  await client.evaluate('window.__editorBeforeReload = 2; true');
  const restored = await fetch(`http://127.0.0.1:${PORT}/api/content/waves`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: original });
  assert.equal(restored.status, 200);
  await client.waitFor('window.__ORBITAL_PURGE__ && typeof window.__editorBeforeReload === "undefined" && document.readyState === "complete"', { label: 'hot reload after restore', timeout: 15000 });
  await sleep(450);
  assert.equal(await client.evaluate('__ORBITAL_PURGE__.state.game.world.wavePlan.countMax'), 11, 'original waves restored');
  assert.deepEqual(errors, [], 'no browser exceptions or console errors');
  console.log('PASS    Content workbench files load, invalid saves rejected, valid JSON save hot-reloads Game waves, original restored');
}

try { await main(); }
catch (error) { console.error(error.stack || error); process.exitCode = 1; }
finally {
  try { client?.close(); } catch {}
  if (chrome?.pid) spawnSync('taskkill', ['/pid', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
  try { server?.kill(); } catch {}
  // Ensure an interrupted test never leaves edited content behind.
  if (fs.readFileSync(WAVES_PATH, 'utf8') !== original) {
    fs.writeFileSync(WAVES_PATH, original);
    spawnSync(process.execPath, ['tools/build-content.mjs'], { cwd: ROOT, stdio: 'ignore' });
  }
}
