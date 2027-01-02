#!/usr/bin/env node
// Real-browser validation: Field Drafts are playable from the normal Operation Board
// with the player's current loadout and WITHOUT Tester Mode / god mode.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CdpClient } from './cdp-client.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.FIELD_DRAFT_E2E_HTTP_PORT || 4196);
const CDP_PORT = Number(process.env.FIELD_DRAFT_E2E_CDP_PORT || 9392);
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.error('No Chrome/Edge executable found. Set CHROME_PATH.'); process.exit(2); }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'orbital-purge-field-drafts-'));
let server = null, chrome = null, client = null;

async function main() {
  server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' }, stdio: 'ignore' });
  let healthy = false;
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok) { healthy = true; break; } } catch {} await sleep(100); }
  assert.ok(healthy, 'local server did not start');
  chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP_PORT}`, '--remote-allow-origins=*', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--force-device-scale-factor=1', '--window-size=1440,900', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  client = await CdpClient.attach(CDP_PORT); await client.init();
  const errors = [];
  client.on('Runtime.exceptionThrown', (e) => errors.push('EXCEPTION: ' + (e.exceptionDetails.exception?.description || e.exceptionDetails.text)));
  client.on('Runtime.consoleAPICalled', (e) => { if (e.type === 'error') errors.push('CONSOLE: ' + e.args.map((a) => a.value ?? a.description).join(' ')); });
  const ev = (expr) => client.evaluate(expr);
  await client.navigate(`http://127.0.0.1:${PORT}/?seed=12345`);
  await client.waitFor('window.__ORBITAL_PURGE__ && document.readyState === "complete"', { label: 'boot', timeout: 20000 });
  await sleep(500);
  assert.equal(await ev('__ORBITAL_PURGE__.state.profile.testerMode'), false, 'fresh profile is not in Tester Mode');
  await ev("document.getElementById('btn-start').click()");
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'operation board' });
  assert.equal(await ev("document.getElementById('btn-field-drafts').hidden"), false, 'Field Drafts button visible to normal players');
  await ev("document.getElementById('btn-field-drafts').click()");
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'drafts' && document.querySelectorAll('[data-draft-launch]').length === 3", { label: 'field drafts list' });
  const labels = await ev("[...document.querySelectorAll('[data-draft-launch]')].map(b=>b.innerText)");
  for (const pattern of [/Convoy Run \(draft\)/, /Arena Drill \(draft\)/, /Signal Siege \(draft\)/]) assert.ok(labels.some((l) => pattern.test(l)), 'draft card ' + pattern);
  await sleep(150); await client.screenshot(path.join(ROOT, 'captures', 'field-drafts-menu.png'));
  await ev("document.querySelector('[data-draft-launch=\"convoy-run\"]').click(); true");
  await client.waitFor("__ORBITAL_PURGE__.state.started && __ORBITAL_PURGE__.state.game.draftId === 'convoy-run' && __ORBITAL_PURGE__.state.game.time > 0.25", { label: 'normal convoy run started' });
  const info = await ev("(() => { const S=__ORBITAL_PURGE__.state, g=S.game; return {testerMode:g.testerMode,profileTester:S.profile.testerMode,hp:g.player.hp,maxHp:g.player.maxHp,ammo:g.player.ammo,draftId:g.draftId,campaignRun:S.campaignRun,zones:g.draftZones.map(z=>z.kind),objectives:g.draftObjectives.map(o=>o.type),hud:document.getElementById('objective-text').textContent,kicker:document.getElementById('objective-kicker').textContent,alerts:document.getElementById('alerts').innerText}; })()");
  assert.equal(info.testerMode, false); assert.equal(info.profileTester, false); assert.equal(info.hp, info.maxHp); assert.equal(info.ammo, 24);
  assert.equal(info.draftId, 'convoy-run'); assert.equal(info.campaignRun, null); assert.deepEqual(info.zones, ['escort']); assert.deepEqual(info.objectives, ['escort', 'reach']);
  assert.match(info.hud, /ESCORT VANGUARD BEACON/); assert.match(info.kicker, /Convoy Run/); assert.match(info.alerts, /Level draft loaded/);
  const damaged = await ev("(() => { const g=__ORBITAL_PURGE__.state.game, before=g.player.hp; g.damagePlayer(9,g.player.x,g.player.y,'field-draft-test'); return {before,after:g.player.hp}; })()");
  assert.ok(damaged.after < damaged.before, 'normal Field Draft run uses real damage, not tester god mode');
  assert.deepEqual(errors, [], 'no browser exceptions or console errors');
  console.log('PASS    Field Drafts accessible from normal Operation Board without Tester Mode; 3 draft cards load; Convoy Run launches with normal HP/ammo/hud and real damage');
}

try { await main(); }
catch (error) { console.error(error.stack || error); process.exitCode = 1; }
finally {
  try { client?.close(); } catch {}
  if (chrome?.pid) spawnSync('taskkill', ['/pid', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
  try { server?.kill(); } catch {}
}
