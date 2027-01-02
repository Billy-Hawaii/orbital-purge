#!/usr/bin/env node
// Real-browser validation of the Tester Mode / Super Player flow and sandbox.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CdpClient } from './cdp-client.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIVE_URL = process.env.TESTER_E2E_URL || null;
const PORT = Number(process.env.TESTER_E2E_HTTP_PORT || 4192);
const CDP_PORT = Number(process.env.TESTER_E2E_CDP_PORT || 9370);
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.error('No Chrome/Edge executable found. Set CHROME_PATH.'); process.exit(2); }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'orbital-purge-tester-e2e-'));
let server = null, chrome = null, client = null, failed = false;

async function main() {
  if (!LIVE_URL) {
    server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' }, stdio: 'ignore' });
    let healthy = false;
    for (let i = 0; i < 50; i++) {
      try { if ((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok) { healthy = true; break; } } catch {}
      await sleep(100);
    }
    assert.ok(healthy, 'local server did not start');
  }
  chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP_PORT}`, '--remote-allow-origins=*', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--force-device-scale-factor=1', '--window-size=1440,900', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  client = await CdpClient.attach(CDP_PORT);
  await client.init();
  const errors = [];
  client.on('Runtime.exceptionThrown', (e) => errors.push('EXCEPTION: ' + (e.exceptionDetails.exception?.description || e.exceptionDetails.text)));
  client.on('Runtime.consoleAPICalled', (e) => { if (e.type === 'error') errors.push('CONSOLE: ' + e.args.map((a) => a.value ?? a.description).join(' ')); });
  const snap = (expr) => client.evaluate(expr);
  const pagePoint = async (wx, wy) => client.evaluate(`(() => { const S=__ORBITAL_PURGE__.state; const p=S.renderer.worldToScreen(${wx},${wy}); const r=document.getElementById('game-canvas').getBoundingClientRect(); return {x:p.x+r.left,y:p.y+r.top}; })()`);
  const click = async (sel) => client.clickSelector(sel);
  await client.navigate(LIVE_URL ? `${LIVE_URL}${LIVE_URL.includes('?') ? '&' : '?'}seed=42069&topdown=1` : `http://127.0.0.1:${PORT}/?seed=42069&topdown=1`);
  await client.waitFor('window.__ORBITAL_PURGE__ && document.readyState === "complete"', { label: 'boot', timeout: 20000 });
  await sleep(600);

  console.log('TESTER  title toggle grants all content without marking campaign complete');
  assert.equal(await snap("document.getElementById('btn-tester-title').innerText"), 'Tester mode');
  await click('#btn-tester-title');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.testerMode === true", { label: 'tester mode enabled' });
  assert.equal(await snap("document.getElementById('btn-tester-title').innerText"), 'Tester mode: ON');
  const granted = await snap("(() => { const p=__ORBITAL_PURGE__.state.profile; return {weapons:p.unlockedWeapons.length,armors:p.unlockedArmor.length,attachments:p.unlockedAttachments.length,modules:p.modules.length,xp:p.xp,req:p.requisition,samples:p.sampleBank,merit:p.merit,worlds:Object.values(p.ledger.liberation).filter(v=>v===100).length,completed:p.campaign.completed.length}; })()");
  console.log('        granted', JSON.stringify(granted));
  assert.deepEqual(granted, { weapons: 12, armors: 5, attachments: 4, modules: 3, xp: 2500, req: 999999, samples: 999999, merit: 999999, worlds: 6, completed: 0 });
  await click('#btn-start');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'tester board' });
  assert.equal(await snap("document.getElementById('btn-tester-sandbox').classList.contains('hidden')"), false, 'Sandbox button visible in tester mode');
  assert.deepEqual(await snap("[...document.querySelectorAll('#mission-list [data-deployment-campaign]')].map(b=>b.disabled)"), [false, false, false, false], 'all campaign missions unlocked for testing');
  assert.equal(await snap("document.querySelectorAll('#loadout-weapons [data-weapon]').length"), 12, 'all weapons available in loadout');
  await click('#btn-armory');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'armory'", { label: 'tester armory' });
  assert.ok(await snap("[...document.querySelectorAll('#weapon-rack [data-armory-weapon]')].every(b=>!b.disabled)"), 'all twelve weapon rack cards equipped/equippable');
  assert.ok(await snap("[...document.querySelectorAll('#armor-list [data-armor]')].every(b=>!b.disabled)"), 'all five armor cards equip-able');
  await click('#btn-close-armory');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'back to tester board' });

  console.log('SANDBOX any world / mission loop / difficulty / conditions');
  await click('#btn-tester-sandbox');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'tester'", { label: 'tester sandbox opened' });
  assert.equal(await snap("document.querySelectorAll('#tester-options [data-tester-world]').length"), 6);
  assert.equal(await snap("document.querySelectorAll('#tester-options [data-tester-mission]').length"), 4);
  assert.equal(await snap("document.querySelectorAll('#tester-options [data-tester-difficulty]').length"), 4);
  assert.equal(await snap("document.querySelectorAll('#tester-options [data-tester-modifier]').length"), 5);
  await click('[data-tester-world="tallow"]');
  await click('[data-tester-mission="hatch"]');
  await click('[data-tester-difficulty="legend"]');
  await click('[data-tester-modifier="frenzy"]');
  await click('[data-tester-modifier="ironhide"]');
  assert.deepEqual(await snap("__ORBITAL_PURGE__.state.testerConfig"), { worldId: 'tallow', missionId: 'hatch', difficultyId: 'legend', modifiers: ['frenzy', 'ironhide'], draftId: null });
  await click('#btn-tester-deploy');
  await client.waitFor("__ORBITAL_PURGE__.state.started && __ORBITAL_PURGE__.state.game.worldId === 'tallow' && __ORBITAL_PURGE__.state.game.mission.id === 'hatch' && __ORBITAL_PURGE__.state.game.difficulty.id === 'legend' && __ORBITAL_PURGE__.state.game.modifierIds.includes('frenzy') && __ORBITAL_PURGE__.state.game.modifierIds.includes('ironhide')", { label: 'sandbox drops on Tallow Gate with hatch/legend/conditions' });
  console.log('        sandbox game', await snap("(() => { const g=__ORBITAL_PURGE__.state.game; return {world:g.worldId,biome:g.biomeDef.id,mission:g.mission.name,difficulty:g.difficulty.name,modifiers:g.modifierIds,testerMode:g.testerMode,campaignRun:__ORBITAL_PURGE__.state.campaignRun,ownedWeapons:g.weaponOrder.length}; })()"));
  assert.equal(await snap("__ORBITAL_PURGE__.state.campaignRun"), null);
  assert.equal(await snap("__ORBITAL_PURGE__.state.profile.campaign.completed.length"), 0);
  assert.equal(await snap("__ORBITAL_PURGE__.state.game.weaponOrder.length"), 12);

  console.log('SUPER   god mode, infinite ammo, triple damage and zero cooldowns in the sandbox');
  await snap(`(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; g.waveTimer=99999; g._spawnAmbientWave=()=>{g.waveTimer=99999;}; g.enemies=[]; g.acidShots=[]; p.hp=p.maxHp; p.angle=0; g.aim.x=p.x+200; g.aim.y=p.y; const e=g.spawnEnemy('brute', p.x+100, p.y, {alerted:false}); e.attackTimer=99; e.chargeCooldown=99; return true; })()`);
  assert.equal(await snap("(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; const hp=p.hp; const hit=g.damagePlayer(60,p.x,p.y,'tester-test'); return {hit,hp:p.hp,hpBefore:hp,damageTaken:g.stats.damageTaken}; })()").then((r) => r.hp === 100 && r.hit === false && r.damageTaken === 0), true, 'god mode ignores a 60-damage hit');
  assert.equal(await snap("(() => { const g=__ORBITAL_PURGE__.state.game; g.stratagemCd.orbital=20; g.stratagemCd.resupply=15; g._updateCooldowns(0.016); return g.stratagemCd.orbital===0 && g.stratagemCd.resupply===0; })()"), true, 'stratagem cooldowns stay zero');
  const tgt = await snap("(() => { const g=__ORBITAL_PURGE__.state.game, e=g.enemies[0], p=g.player; g.setAim(e.x,e.y); p.angle=Math.atan2(e.y-p.y,e.x-p.x); return {x:e.x,y:e.y}; })()");
  const pt = await pagePoint(tgt.x, tgt.y);
  await client.mouseMove(pt.x, pt.y);
  await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', buttons: 1, clickCount: 1 });
  await sleep(230);
  await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(120);
  const superResult = await snap("(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player, e=g.enemies[0]; return {shots:g.stats.shotsFired,ammo:p.ammo,reserve:p.reserve,bruteHp:e?.hp??0,bruteMax:e?.maxHp??0}; })()");
  console.log('        super fire', JSON.stringify(superResult));
  assert.ok(superResult.shots > 0 && superResult.ammo === 24 && superResult.reserve === 144, 'real mouse firing spends no ammo');
  assert.ok(superResult.bruteMax === 0 || superResult.bruteHp < superResult.bruteMax, 'triple-damage shots hurt the Brute');

  console.log('SANDBOX win does not touch campaign completion');
  await snap("(() => { const g=__ORBITAL_PURGE__.state.game; g.enemies=[]; g.waveTimer=99999; g._spawnAmbientWave=()=>{g.waveTimer=99999;}; for(const s of g.spires){ if(s.alive) g._damageSpire(s,9999,'tester-test'); } for(const d of ['up','up','down','down']) g.inputArrow(d); g.player.x=g.lz.x; g.player.y=g.lz.y; __ORBITAL_PURGE__.advanceSimulation(22.2); g.player.x=g.lz.x; g.player.y=g.lz.y; __ORBITAL_PURGE__.advanceSimulation(0.6); })()");
  await client.waitFor("__ORBITAL_PURGE__.state.game.status === 'ended'", { label: 'sandbox extraction ended' });
  await sleep(850);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.result'), 'victory');
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.campaign.completed.length'), 0, 'sandbox victory does not complete a campaign mission');
  assert.equal(await snap("document.getElementById('end-memo').hidden"), true, 'sandbox end screen has no campaign memo');
  assert.equal(await snap("document.getElementById('campaign-ending').classList.contains('hidden')"), true, 'no campaign ending after sandbox');
  await click('#btn-title-end');
  await client.waitFor("__ORBITAL_PURGE__.state.started === false", { label: 'title after sandbox' });

  console.log('OFF     tester toggle off restores sequential locks but keeps granted gear');
  await click('#btn-tester-title');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.testerMode === false", { label: 'tester mode disabled' });
  assert.equal(await snap("document.getElementById('btn-tester-title').innerText"), 'Tester mode');
  await click('#btn-start');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'normal board again' });
  assert.equal(await snap("document.getElementById('btn-tester-sandbox').classList.contains('hidden')"), true, 'Sandbox button is hidden outside tester mode');
  assert.deepEqual(await snap("[...document.querySelectorAll('#mission-list [data-deployment-campaign]')].map(b=>b.disabled)"), [false, true, true, true], 'campaign locks return after tester mode off');
  assert.equal(await snap("__ORBITAL_PURGE__.state.profile.unlockedWeapons.length"), 12, 'granted gear persists locally');
  assert.deepEqual(errors, [], 'browser log should be clean');
  console.log('PASS    Tester Mode / Super Player and sandbox are working');
}

main().catch((error) => { failed = true; console.error(error?.stack || error); }).finally(async () => {
  try { client?.close(); } catch {}
  if (chrome?.pid) spawnSync('taskkill', ['/pid', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
  try { server?.kill(); } catch {}
  await sleep(200);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  process.exitCode = failed ? 1 : 0;
});
