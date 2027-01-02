#!/usr/bin/env node
// Real-browser validation for the Tester Sandbox level-draft preview.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CdpClient } from './cdp-client.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.DRAFT_E2E_HTTP_PORT || 4195);
const CDP_PORT = Number(process.env.DRAFT_E2E_CDP_PORT || 9391);
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.error('No Chrome/Edge executable found. Set CHROME_PATH.'); process.exit(2); }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'orbital-purge-level-draft-'));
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
  await ev('__ORBITAL_PURGE__.setTesterMode(true)');
  await ev("document.getElementById('btn-start').click()");
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'deployment' });
  await ev("document.getElementById('btn-tester-sandbox').click()");
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'tester' && document.querySelectorAll('[data-tester-draft]').length === 4", { label: 'draft selector rendered' });
  const draftLabel = await ev("document.querySelector('[data-tester-draft=\"example-drill\"]').innerText");
  assert.match(draftLabel, /Arena Drill \(draft\)/); assert.match(draftLabel, /2 objects/); assert.match(draftLabel, /1 trigger/);
  const siegeLabel = await ev("document.querySelector('[data-tester-draft=\"signal-siege\"]').innerText");
  assert.match(siegeLabel, /Signal Siege \(draft\)/); assert.match(siegeLabel, /3 objectives/);
  const convoyLabel = await ev("document.querySelector('[data-tester-draft=\"convoy-run\"]').innerText");
  assert.match(convoyLabel, /Convoy Run \(draft\)/); assert.match(convoyLabel, /2 objectives/);
  await ev("document.querySelector('[data-tester-draft=\"example-drill\"]').click(); true");
  await ev("document.getElementById('btn-tester-deploy').click()");
  await client.waitFor("__ORBITAL_PURGE__.state.started && __ORBITAL_PURGE__.state.game.draftId === 'example-drill' && __ORBITAL_PURGE__.state.game.time > 0.25", { label: 'draft match started' });
  const info = await ev("(() => { const g=__ORBITAL_PURGE__.state.game; return {draftId:g.draftId,title:g.draft.title,terrain:g.world.terrain.map(z=>z.kind),waveCountMax:g.world.wavePlan.countMax,objects:g.dynamicObjects.map(o=>({id:o.id,state:o.state,hp:o.hp,art:o.art})),triggers:g.draftTriggers.length,objectives:g.draftObjectives.map(o=>({id:o.id,done:o.done,progress:o.progress})),sequenceFired:[...g._draftSequenceFired],enemies:g.enemies.length,alerts:document.getElementById('alerts').innerText}; })()");
  assert.deepEqual(info.terrain, ['highGround', 'channel']); assert.equal(info.waveCountMax, 12); assert.equal(info.objects.length, 2);
  assert.equal(info.triggers, 1); assert.equal(info.objectives.length, 2); assert.deepEqual(info.sequenceFired, [0]);
  assert.ok(info.enemies >= 4); assert.match(info.alerts, /Level draft loaded/);
  await sleep(250);
  await client.screenshot(path.join(ROOT, 'captures', 'upgrade-level-draft.png'));
  const destroyed = await ev("(() => { const g=__ORBITAL_PURGE__.state.game, o=g.dynamicObjects[0], before=g.stats.samples; g._damageDynamicObject(o, 20, 'e2e'); const mid=o.state; g._damageDynamicObject(o, 20, 'e2e'); return {mid,state:o.state,alive:o.alive,samplesDelta:g.stats.samples-before,events:g.events.slice(-7).map(e=>({type:e.type,text:e.text||null,reward:e.rewardId||null,object:e.objectId||null})),vfx:g.vfx.map(v=>v.kind)}; })()");
  assert.equal(destroyed.mid, 'damaged'); assert.equal(destroyed.state, 'destroyed'); assert.equal(destroyed.alive, false); assert.equal(destroyed.samplesDelta, 2);
  assert.ok(destroyed.events.some((e) => e.type === 'objectDestroyed' && e.object === 'brazier-west'));
  assert.ok(destroyed.events.some((e) => e.type === 'draftMessage' && /Brazier ruptured/.test(e.text)));
  assert.ok(destroyed.events.some((e) => e.type === 'rewardGranted' && e.reward === 'brazier-bonus'));
  assert.ok(destroyed.vfx.includes('upgradeSpark')); assert.ok(destroyed.vfx.includes('grenadeExplosion'));
  const beforeBank = await ev("(() => { const p=__ORBITAL_PURGE__.state.profile; return {req:p.requisition,xp:p.xp,samples:p.sampleBank}; })()");
  await ev("(() => { const S=__ORBITAL_PURGE__.state, g=S.game; g.stats.requisitionBonus=13; g.stats.xpBonus=7; for (const o of g.draftObjectives) { o.done=true; o.progress=o.count; } g.extraction.available=true; g.extraction.called=true; g.extraction.timer=0.001; g.extraction.dropshipArrived=false; g.player.x=g.lz.x; g.player.y=g.lz.y; return true; })()");
  await client.waitFor('__ORBITAL_PURGE__.state.endShown === true', { label: 'draft victory after-action', timeout: 10000 });
  const finishState = await ev("(() => { const S=__ORBITAL_PURGE__.state, g=S.game; return {status:g.status,result:g.result,campaignRun:S.campaignRun}; })()");
  assert.equal(finishState.status, 'ended'); assert.equal(finishState.result, 'victory'); assert.equal(finishState.campaignRun, null, 'draft victory remains a sandbox run');
  const afterBank = await ev("(() => { const p=__ORBITAL_PURGE__.state.profile; return {req:p.requisition,xp:p.xp,samples:p.sampleBank}; })()");
  assert.ok(afterBank.req - beforeBank.req >= 13, 'draft requisition reward is banked on victory');
  assert.ok(afterBank.xp - beforeBank.xp >= 7, 'draft xp reward is banked on victory');
  assert.ok(afterBank.samples - beforeBank.samples >= 2, 'draft sample reward is banked on victory');

  // Second draft: hold + survive objectives, staged rewards and authored hold-zone rendering.
  await client.navigate(`http://127.0.0.1:${PORT}/?seed=12345`);
  await client.waitFor('window.__ORBITAL_PURGE__ && document.readyState === "complete"', { label: 'second boot', timeout: 20000 });
  await sleep(500);
  await ev('__ORBITAL_PURGE__.setTesterMode(true)');
  await ev("document.getElementById('btn-start').click()");
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'second deployment' });
  await ev("document.getElementById('btn-tester-sandbox').click()");
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'tester' && document.querySelectorAll('[data-tester-draft]').length === 4", { label: 'second draft selector' });
  await ev("document.querySelector('[data-tester-draft=\"signal-siege\"]').click(); true");
  await ev("document.getElementById('btn-tester-deploy').click()");
  await client.waitFor("__ORBITAL_PURGE__.state.started && __ORBITAL_PURGE__.state.game.draftId === 'signal-siege' && __ORBITAL_PURGE__.state.game.time > 0.25", { label: 'signal siege started' });
  const sigInfo = await ev("(() => { const g=__ORBITAL_PURGE__.state.game; return {waveCountMax:g.world.wavePlan.countMax,zones:g.draftZones.map(z=>({id:z.id,kind:z.kind,x:z.x,y:z.y,radius:z.radius})),objectives:g.draftObjectives.map(o=>({id:o.id,type:o.type,target:o.target,count:o.count})),objects:g.dynamicObjects.length,triggers:g.draftTriggers.length,extractionAvailable:g.extraction.available}; })()");
  assert.equal(sigInfo.waveCountMax, 13); assert.equal(sigInfo.zones.length, 1); assert.equal(sigInfo.objects, 1); assert.equal(sigInfo.triggers, 2);
  assert.deepEqual(sigInfo.objectives.map((o) => o.type), ['hold', 'survive', 'reach']); assert.equal(sigInfo.extractionAvailable, false);
  const sigHud = await ev("({kicker:document.getElementById('objective-kicker').textContent,text:document.getElementById('objective-text').textContent})");
  assert.match(sigHud.kicker, /Signal Siege/); assert.match(sigHud.text, /HOLD RELAY OVERWATCH|SURVIVE ORBITAL STATIC/);
  await ev("(() => { const g=__ORBITAL_PURGE__.state.game, z=g.draftZones[0]; g.player.x=z.x; g.player.y=z.y; g.player.hp=1e9; g.player.invuln=1e9; return true; })()");
  await client.waitFor("__ORBITAL_PURGE__.state.game.draftObjectives.find(o=>o.id==='hold-relay').done === true", { label: 'hold objective completes in authored zone', timeout: 10000 });
  await sleep(180);
  await client.screenshot(path.join(ROOT, 'captures', 'upgrade-signal-siege.png'));
  const holdState = await ev("(() => { const g=__ORBITAL_PURGE__.state.game; return {hold:g.draftObjectives.find(o=>o.id==='hold-relay').progress,survive:g.draftObjectives.find(o=>o.id==='survive-static').progress,samples:g.stats.samples,alerts:document.getElementById('alerts').innerText,hud:document.getElementById('objective-text').textContent}; })()");
  assert.ok(holdState.hold >= 6); assert.ok(holdState.samples >= 3, 'hold-complete grants samples during natural hold'); assert.match(holdState.alerts, /Relay overwatch locked/);
  assert.match(holdState.hud, /SURVIVE ORBITAL STATIC/);
  await client.waitFor("(() => { const g=__ORBITAL_PURGE__.state.game; return g.draftObjectives.find(o=>o.id==='survive-static').done && g.extraction.available; })()", { label: 'survive completes and extraction unlocks', timeout: 10000 });
  const sigDone = await ev("(() => { const g=__ORBITAL_PURGE__.state.game; return {reqBonus:g.stats.requisitionBonus,xpBonus:g.stats.xpBonus,survive:g.draftObjectives.find(o=>o.id==='survive-static').progress,alerts:document.getElementById('alerts').innerText}; })()");
  assert.equal(sigDone.reqBonus, 25); assert.equal(sigDone.xpBonus, 15); assert.match(sigDone.alerts, /Orbital static passed/);

  // Third draft: escort zone advances its authored path only while the player stays close.
  await client.navigate(`http://127.0.0.1:${PORT}/?seed=12345`);
  await client.waitFor('window.__ORBITAL_PURGE__ && document.readyState === "complete"', { label: 'third boot', timeout: 20000 });
  await sleep(500);
  await ev('__ORBITAL_PURGE__.setTesterMode(true)');
  await ev("document.getElementById('btn-start').click()");
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'third deployment' });
  await ev("document.getElementById('btn-tester-sandbox').click()");
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'tester' && document.querySelectorAll('[data-tester-draft]').length === 4", { label: 'third draft selector' });
  await ev("document.querySelector('[data-tester-draft=\"convoy-run\"]').click(); true");
  await ev("document.getElementById('btn-tester-deploy').click()");
  await client.waitFor("__ORBITAL_PURGE__.state.started && __ORBITAL_PURGE__.state.game.draftId === 'convoy-run' && __ORBITAL_PURGE__.state.game.time > 0.25", { label: 'convoy run started' });
  const convoyInfo = await ev("(() => { const g=__ORBITAL_PURGE__.state.game; return {zone:g.draftZones[0].kind,path:g.draftZones[0].path.length,x:g.draftZones[0].x,y:g.draftZones[0].y,objectives:g.draftObjectives.map(o=>o.type),hud:document.getElementById('objective-text').textContent}; })()");
  assert.equal(convoyInfo.zone, 'escort'); assert.equal(convoyInfo.path, 4);
  assert.ok(convoyInfo.x < 1800 && convoyInfo.y < 2060, 'escort zone already moving along its authored path because player spawned inside its radius');
  assert.deepEqual(convoyInfo.objectives, ['escort', 'reach']); assert.match(convoyInfo.hud, /ESCORT VANGUARD BEACON/);
  await ev("(() => { const g=__ORBITAL_PURGE__.state.game; g.player.hp=1e9; g.player.invuln=1e9; window.__convoyBoot=setInterval(()=>{ g.player.x=g.draftZones[0].x; g.player.y=g.draftZones[0].y; }, 30); return true; })()");
  await client.waitFor("__ORBITAL_PURGE__.state.game.draftObjectives.find(o=>o.id==='escort-beacon').done === true", { label: 'convoy escort reaches ridge', timeout: 12000 });
  await ev('clearInterval(window.__convoyBoot); true');
  const convoyDone = await ev("(() => { const g=__ORBITAL_PURGE__.state.game; return {x:g.draftZones[0].x,y:g.draftZones[0].y,progress:g.draftObjectives.find(o=>o.id==='escort-beacon').progress,samples:g.stats.samples,reqBonus:g.stats.requisitionBonus,available:g.extraction.available,alerts:document.getElementById('alerts').innerText}; })()");
  assert.equal(convoyDone.x, 1470); assert.equal(convoyDone.y, 1620); assert.equal(convoyDone.progress, 6);
  assert.equal(convoyDone.samples, 4); assert.equal(convoyDone.reqBonus, 30); assert.equal(convoyDone.available, true);
  assert.match(convoyDone.alerts, /Vanguard beacon reached the ridge/);
  await client.screenshot(path.join(ROOT, 'captures', 'upgrade-convoy-run.png'));
  assert.deepEqual(errors, [], 'no browser exceptions or console errors');
  console.log('PASS    Tester Sandbox drafts: example-drill object/reward/victory banking; signal-siege hold/survive staged bonuses; convoy-run escort path movement, rewards and extraction gating');
}

try { await main(); }
catch (error) { console.error(error.stack || error); process.exitCode = 1; }
finally {
  try { client?.close(); } catch {}
  if (chrome?.pid) spawnSync('taskkill', ['/pid', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
  try { server?.kill(); } catch {}
}
