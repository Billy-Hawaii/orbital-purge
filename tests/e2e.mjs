#!/usr/bin/env node
// Real-browser smoke test for ORBITAL PURGE. Starts its own server and Chrome.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CdpClient } from './cdp-client.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HTTP_PORT = Number(process.env.E2E_HTTP_PORT || 4185);
const CDP_PORT = Number(process.env.E2E_CDP_PORT || 9365);
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const chromePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!chromePath) { console.error('No Chrome/Edge executable found. Set CHROME_PATH.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'orbital-purge-e2e-'));
let server = null, chrome = null, client = null, failed = false;

async function pagePoint(wx, wy) {
  return client.evaluate(`(() => { const S=__ORBITAL_PURGE__.state; const p=S.renderer.worldToScreen(${wx},${wy}); const r=document.getElementById('game-canvas').getBoundingClientRect(); return {x:p.x+r.left,y:p.y+r.top}; })()`);
}
async function snap(expr) { return client.evaluate(expr); }
async function arrow(dir) {
  const map = { up: ['ArrowUp', 38], right: ['ArrowRight', 39], down: ['ArrowDown', 40], left: ['ArrowLeft', 37] };
  const [key, vk] = map[dir];
  await client.pressKey(key, key, vk);
}
async function code(...dirs) { for (const d of dirs) await arrow(d); }

async function main() {
  server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(HTTP_PORT), HOST: '127.0.0.1' }, stdio: 'ignore' });
  let healthy = false;
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`http://127.0.0.1:${HTTP_PORT}/api/health`)).ok) { healthy = true; break; } } catch {}
    await sleep(100);
  }
  assert.ok(healthy, 'local server did not start');
  chrome = spawn(chromePath, [
    '--headless=new', `--remote-debugging-port=${CDP_PORT}`, '--remote-allow-origins=*', '--disable-gpu', '--hide-scrollbars',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--force-device-scale-factor=1',
    '--window-size=1440,900', `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: 'ignore' });
  client = await CdpClient.attach(CDP_PORT);
  await client.init();
  const errors = [];
  client.on('Runtime.exceptionThrown', (e) => errors.push('EXCEPTION: ' + (e.exceptionDetails.exception?.description || e.exceptionDetails.text)));
  client.on('Runtime.consoleAPICalled', (e) => { if (e.type === 'error') errors.push('CONSOLE: ' + e.args.map((a) => a.value ?? a.description).join(' ')); });
  client.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push('LOG: ' + e.entry.text); });

  console.log('BOOT    title, emblem, low-detail art and VFX sheets');
  await client.navigate(`http://127.0.0.1:${HTTP_PORT}/?seed=12345&topdown=1`);
  await client.waitFor('window.__ORBITAL_PURGE__ && document.readyState === "complete"', { label: 'game boot' });
  await sleep(550);
  assert.equal(await snap('__ORBITAL_PURGE__.state.started'), false);
  assert.equal(await snap("document.getElementById('title-screen').classList.contains('hidden')"), false);
  assert.ok(await snap("document.querySelector('#title-art').naturalWidth") === 512);
  const sprites = await snap(`Object.fromEntries(Object.entries(__ORBITAL_PURGE__.state.renderer.assets).map(([k,v])=>[k,v?.naturalWidth||0]))`);
  for (const [key, width] of Object.entries({ player: 64, skitter: 48, spitter: 64, brute: 96, shrieker: 64, burrower: 80, spire: 96, dropPod: 96, dropship: 128, supplyPod: 64, sample: 48, boulder: 96, sporePod: 48, sentinel: 96 })) {
    assert.equal(sprites[key], width, `${key} sprite should load`);
  }
  assert.equal(await snap('__ORBITAL_PURGE__.assets.vfx.orbital.frames.length'), 13);
  assert.equal(await snap('__ORBITAL_PURGE__.assets.vfx.ichor.frames.length'), 8);
  assert.equal(await snap('__ORBITAL_PURGE__.assets.vfx.gore.frames.length'), 9);
  assert.equal(await snap('__ORBITAL_PURGE__.assets.vfx.blood.frames.length'), 12);
  assert.equal(await snap('__ORBITAL_PURGE__.state.renderer.assets.bloodPool.naturalWidth'), 96);
  assert.ok(await snap('__ORBITAL_PURGE__.assets.vfx.orbital.image.naturalWidth') > 100);
  const directional = await snap(`(() => { const d=__ORBITAL_PURGE__.assets.directional; return Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{cell:v.cell,columns:v.columns,rows:v.rows,dirs:v.dirs,states:v.states,layout:v.layout,slotsPerDirection:v.slotsPerDirection,width:v.atlas?.naturalWidth||0,height:v.atlas?.naturalHeight||0}]))})()`);
  assert.deepEqual(Object.keys(directional).sort(), ['brute', 'burrower', 'player', 'shrieker', 'skitter', 'spitter']);
  for (const [id, pack] of Object.entries(directional)) {
    const expectedCell = { brute: 96, burrower: 80, player: 64, shrieker: 64, skitter: 48, spitter: 64 }[id];
    assert.deepEqual(pack.dirs, ['east', 'south', 'west', 'north'], `${id} atlas rows cover all cardinals`);
    assert.equal(pack.cell, expectedCell, `${id} cell size`);
    assert.equal(pack.columns, 10, `${id} atlas columns = still + 9 walk frames`);
    assert.equal(pack.rows, 12, `${id} atlas rows = idle/walk + attack + defend blocks`);
    assert.equal(pack.width, expectedCell * 10, `${id} atlas width loaded`);
    assert.equal(pack.height, expectedCell * 12, `${id} atlas height loaded`);
    assert.equal(pack.layout, 'direction-major', `${id} uses direction-major slots`);
    assert.equal(pack.slotsPerDirection, 30, `${id} 30 slots per direction`);
    const expected = { idle: [0,4], move: [4,6], attack: [10,8], defend: [18,4], hit: [22,4], death: [26,4] };
    for (const [state, [slot,count]] of Object.entries(expected)) {
      assert.equal(pack.states[state].slot, slot, `${id}/${state} slot`);
      assert.equal(pack.states[state].frameCount, count, `${id}/${state} frames`);
      assert.ok(pack.states[state].fps > 0, `${id}/${state} fps`);
    }
    assert.equal(pack.states.idle.loop, true, `${id} idle loop`);
    assert.equal(pack.states.move.loop, true, `${id} move loop`);
    assert.equal(pack.states.death.loop, false, `${id} death one-shot`);
  }

  console.log('I18N   title, board and live HUD switch across English, 繁體中文, 简体中文 and Deutsch');
  const setLanguage = async (value) => {
    await snap(`(() => { const s = document.querySelector('.language-select'); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await sleep(220);
    await client.waitFor(`document.documentElement.lang === ${JSON.stringify(value)}`, { label: `language ${value}` });
  };
  await setLanguage('zh-Hans');
  assert.match(await snap("document.querySelector('.title-logo').innerText"), /轨道[\s\S]*净化/);
  assert.match(await snap("document.getElementById('btn-start').innerText"), /开始空投/);
  assert.deepEqual(await snap("[...document.querySelectorAll('.language-select')].map(s=>s.value)"), ['zh-Hans', 'zh-Hans']);
  await client.clickSelector('#btn-start');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'zh-Hans board' });
  assert.equal(await snap("document.querySelector('#deployment-screen h2').innerText"), '作战板。');
  assert.match(await snap("document.getElementById('mission-list').innerText"), /静默播种[\s\S]*锻炉合唱[\s\S]*成熟烟囱[\s\S]*休耕王冠/);
  assert.match(await snap("document.getElementById('deployment-summary').innerText"), /标准[\s\S]*部署产出/);
  await setLanguage('de');
  assert.match(await snap("document.querySelector('#deployment-screen h2').innerText"), /Operationstafel/);
  assert.match(await snap("document.getElementById('mission-list').innerText"), /STILLE SAAT[\s\S]*DER GIESSEREICHE CHOR[\s\S]*REIFER SCHLOT[\s\S]*BRACHKRONE/);
  assert.match(await snap("document.getElementById('deployment-summary').innerText"), /STANDARD[\s\S]*BASALTSCHLUCHT/);
  await setLanguage('zh-Hant');
  assert.equal(await snap("document.querySelector('#deployment-screen h2').innerText"), '作戰板。');
  await client.clickSelector('#btn-close-deployment');
  await client.waitFor("!document.getElementById('title-screen').classList.contains('hidden')", { label: 'title after language test' });
  await setLanguage('en');
  assert.match(await snap("document.querySelector('.title-logo').innerText"), /ORBITAL[\s\S]*PURGE/);
  assert.match(await snap("document.getElementById('btn-start').innerText"), /Begin Drop/);

  console.log('DEPLOY  Begin Drop opens the operation board, then deploys the default contract');
  await client.clickSelector('#btn-start');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment' && !document.getElementById('deployment-screen').classList.contains('hidden')", { label: 'deployment board' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.started'), false, 'board must not start the simulation');
  assert.equal(await snap("document.querySelectorAll('#mission-list [data-deployment-campaign]').length"), 4);
  assert.deepEqual(await snap("[...document.querySelectorAll('#mission-list [data-deployment-campaign]')].map(b=>b.disabled)"), [false, true, true, true], 'fresh campaign must lock every mission after Quiet Seed');
  assert.match(await snap("document.querySelector('#mission-list [data-deployment-campaign=\"foundry-choir\"]').innerText"), /QUIET SEED/, 'Foundry Choir names its prerequisite mission');
  assert.match(await snap("document.querySelector('#mission-list [data-deployment-campaign=\"ripe-chimney\"]').innerText"), /THE FOUNDRY CHOIR/, 'Ripe Chimney names its prerequisite mission');
  assert.match(await snap("document.querySelector('#mission-list [data-deployment-campaign=\"fallow-crown\"]').innerText"), /RIPE CHIMNEY/, 'Fallow Crown names its prerequisite mission');
  assert.equal(await snap("document.querySelectorAll('#difficulty-list [data-difficulty]').length"), 4);
  assert.ok(await snap("[...document.querySelectorAll('#difficulty-list [data-difficulty]')].every(b=>b.disabled)"), 'campaign missions lock difficulty');
  assert.ok(await snap("[...document.querySelectorAll('#modifier-list [data-modifier]')].every(b=>b.disabled)"), 'campaign missions lock conditions');
  assert.equal(await snap("document.querySelectorAll('#loadout-weapons [data-weapon]').length"), 4);
  assert.equal(await snap("document.querySelectorAll('#stratagem-loadout [data-loadout-strat]').length"), 3);
  assert.equal(await snap("document.querySelectorAll('#stratagem-loadout .is-selected').length"), 2);
  assert.match(await snap("document.getElementById('profile-rank').textContent"), /CADET \/\/ LEVEL 1/);
  assert.match(await snap("document.getElementById('mission-list').innerText"), /QUIET SEED[\s\S]*THE FOUNDRY CHOIR[\s\S]*RIPE CHIMNEY[\s\S]*FALLOW CROWN/);
  assert.doesNotMatch(await snap("document.getElementById('mission-list').innerText"), /PURGE PROTOCOL|HATCH CULL|DEAD DROP|SILENT UPLINK/, 'the old four free-play mission type cards are removed from the board');
  assert.match(await snap("document.getElementById('campaign-progress').innerText"), /0 \/ 4[\s\S]*NEXT MISSION[\s\S]*QUIET SEED/, 'board shows campaign completion progress and next mission');
  await client.clickSelector('#btn-deploy');
  await client.waitFor('__ORBITAL_PURGE__.state.started && __ORBITAL_PURGE__.state.game.time > 0.15', { label: 'match start' });
  assert.equal(await snap("document.getElementById('title-screen').classList.contains('hidden')"), true);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.spires.length'), 3);
  assert.ok(await snap('__ORBITAL_PURGE__.audio.ctx !== null'));
  // Isolate movement/input tests from the ambient swarm.
  await snap("(() => { const g=__ORBITAL_PURGE__.state.game; g.waveTimer=99999; g.enemies=[]; })()");

  console.log('MOVE    hold W then dash with Space');
  const p0 = await snap('({x:__ORBITAL_PURGE__.state.game.player.x,y:__ORBITAL_PURGE__.state.game.player.y})');
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87, nativeVirtualKeyCode: 87 });
  await sleep(300);
  await client.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87, nativeVirtualKeyCode: 87 });
  const p1 = await snap('({x:__ORBITAL_PURGE__.state.game.player.x,y:__ORBITAL_PURGE__.state.game.player.y})');
  assert.ok(p0.y - p1.y > 20, 'W should move the trooper up');
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 68, nativeVirtualKeyCode: 68 });
  await client.pressKey('Space', ' ', 32);
  await sleep(230);
  await client.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 68, nativeVirtualKeyCode: 68 });
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.player.dashCooldown') > 0, 'Space should trigger a dash');
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.player.x') > p1.x, 'dash should move the trooper right');
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.player.defendAnimStart') > 0, 'dash triggers the defend animation state');

  console.log('FIRE    real mouse hold hits a Brute; R reloads; G throws grenade; H stims');
  await sleep(1400); // dash cooldown and camera settle
  const targetId = await snap(`(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; const e=g.spawnEnemy('brute', p.x+125, p.y, {alerted:false}); e.attackTimer=99; e.chargeCooldown=99; return e.id; })()`);
  const br = await snap(`(() => { const e=__ORBITAL_PURGE__.state.game.enemies.find(e=>e.id===${JSON.stringify(targetId)}); return {x:e.x,y:e.y}; })()`);
  const tp = await pagePoint(br.x, br.y);
  await client.mouseMove(tp.x, tp.y);
  await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: tp.x, y: tp.y, button: 'left', buttons: 1, clickCount: 1 });
  await sleep(400);
  await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: tp.x, y: tp.y, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(130);
  const fireState = await snap(`(() => { const g=__ORBITAL_PURGE__.state.game; const e=g.enemies.find(e=>e.id===${JSON.stringify(targetId)}); return {shots:g.stats.shotsFired,ammo:g.player.ammo,bruteHp:e?.hp??0}; })()`);
  assert.ok(fireState.shots >= 2, 'holding the mouse should fire repeatedly');
  assert.ok(fireState.ammo < 24, 'shots spend ammo');
  assert.ok(fireState.bruteHp < 240, 'bullets should damage the Brute');
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.player.attackAnimStart') > 0, 'firing triggers the attack animation state');
  const ammoBefore = fireState.ammo;
  await client.pressKey('KeyR', 'r', 82);
  await client.waitFor('__ORBITAL_PURGE__.state.game.player.reloadTimer > 0', { label: 'reload started' });
  await snap('__ORBITAL_PURGE__.advanceSimulation(1.35)');
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.ammo'), 24);
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.player.reserve') < 144);
  // Clear the test Brute before utility checks.
  await snap(`(() => { const g=__ORBITAL_PURGE__.state.game; g.enemies.forEach(e=>e.alive=false); g.enemies=[]; g.acidShots=[]; g.player.hp=40; })()`);
  await client.pressKey('KeyH', 'h', 72);
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.player.hp') > 40, 'H should use a stim');
  await client.mouseMove(tp.x + 80, tp.y + 30);
  await sleep(100);
  const grenadesBefore = await snap('__ORBITAL_PURGE__.state.game.player.grenades');
  await client.pressKey('KeyG', 'g', 71);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.grenades'), grenadesBefore - 1);
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.grenades.length') === 1);

  console.log('STRATAGEM ↑ → ↓ arms Orbital Lance; click marks a cluster');
  const cluster = await snap(`(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; const t={x:p.x+300,y:p.y-20}; for(let i=0;i<9;i++){ const e=g.spawnEnemy('skitter',t.x+Math.cos(i*1.8)*30,t.y+Math.sin(i*1.8)*30,{alerted:false}); e.hp=20; e.attackTimer=99; } g.waveTimer=99999; return t; })()`);
  await code('up', 'right', 'down');
  await client.waitFor("__ORBITAL_PURGE__.state.game.targeting?.type === 'orbital'", { label: 'Orbital armed by arrow code' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.firing'), false);
  const killBefore = await snap('__ORBITAL_PURGE__.state.game.stats.kills');
  const cp = await pagePoint(cluster.x, cluster.y);
  await client.click(cp.x, cp.y);
  await client.waitFor('__ORBITAL_PURGE__.state.game.strikes.length === 1', { label: 'Orbital target marked' });
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.stratagemCd.orbital') > 17);
  await snap('__ORBITAL_PURGE__.advanceSimulation(1.12)');
  await sleep(120);
  const killAfter = await snap('__ORBITAL_PURGE__.state.game.stats.kills');
  assert.ok(killAfter >= killBefore + 3, `Orbital Lance should purge the clustered Skitters (${killBefore} -> ${killAfter})`);
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.vfx.some(v=>v.kind==="orbital")'), 'Orbital VFX sprite is active');
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.vfx.some(v=>v.kind==="gore")'), 'Orbital overkill produces generated gore VFX');
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.decals.some(d=>d.kind==="blood")'), 'Persistent blood decals were left behind');
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.stats.gibs') >= 1, 'Heavy overkill registers gibs');
  await client.screenshot(path.join(os.tmpdir(), 'orbital-purge-e2e-orbital.png'));
  await snap('__ORBITAL_PURGE__.advanceSimulation(0.4)');

  console.log('RESUPPLY ↓ ↓ ↑ → refills the trooper');
  await snap(`(() => { const g=__ORBITAL_PURGE__.state.game; g.enemies=[]; g.acidShots=[]; const p=g.player; p.ammo=1; p.reserve=2; p.stims=0; p.grenades=0; })()`);
  await code('down', 'down', 'up', 'right');
  await client.waitFor('__ORBITAL_PURGE__.state.game.pendingResupply !== null', { label: 'resupply called' });
  await snap('__ORBITAL_PURGE__.advanceSimulation(0.95)');
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.ammo'), 24);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.reserve'), 144);
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.player.stims') >= 1);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.supplyPods.length'), 1);

  console.log('LOADOUT swap Sentinel into the loadout in place of Resupply, then redeploy');
  await snap("(() => { const S=__ORBITAL_PURGE__.state; S.deployment.stratagemIds=['orbital','sentinel']; __ORBITAL_PURGE__.startMatch({silent:true}); })()");
  await client.waitFor("__ORBITAL_PURGE__.state.started && __ORBITAL_PURGE__.state.game.time > 0.15 && __ORBITAL_PURGE__.state.game.stratagemLoadout.includes('sentinel')", { label: 'Sentinel loadout deployed' });

  console.log('SENTINEL ↓ → ↑ ↓ deploys the PixelLab sentry and it kills a nearby Skitter');
  await snap("(() => { const g=__ORBITAL_PURGE__.state.game; g.enemies=[]; g.projectiles=[]; g.player.x=g.lz.x; g.player.y=g.lz.y-66; g.player.dashTimer=0; })()");
  await code('down', 'right', 'up', 'down');
  await client.waitFor('__ORBITAL_PURGE__.state.game.turrets.length === 1', { label: 'sentinel turret deployed' });
  assert.ok(await snap('__ORBITAL_PURGE__.state.game.stratagemCd.sentinel') > 23);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.turrets[0].ammo'), 150);
  await snap("(() => { const g=__ORBITAL_PURGE__.state.game; const bug=g.spawnEnemy('skitter', g.lz.x + 150, g.lz.y - 66); g._turretBug = bug.id; })()");
  await snap('__ORBITAL_PURGE__.advanceSimulation(1.1)');
  assert.ok(await snap("(() => { const g=__ORBITAL_PURGE__.state.game; return (g.enemies.find(e=>e.id===g._turretBug)?.hp ?? 0) < 26; })()"), 'sentry rounds should damage the nearby Skitter');
  await snap('__ORBITAL_PURGE__.state.game.turrets=[]; __ORBITAL_PURGE__.state.game.enemies=[];');

  console.log('EXTRACT destroy spires, enter ↑ ↑ ↓ ↓, wait out dropship and board');
  await snap(`(() => { const g=__ORBITAL_PURGE__.state.game; for(const s of g.spires) if(s.alive) g._damageSpire(s,9999,'e2e'); g.enemies=[]; g._spawnAmbientWave=()=>{ g.waveTimer=99999; }; })()`);
  await client.waitFor('__ORBITAL_PURGE__.state.game.extraction.available === true', { label: 'extraction available' });
  await client.waitFor("!document.getElementById('extract-banner').classList.contains('hidden')", { label: 'extraction banner visible' });
  await code('up', 'up', 'down', 'down');
  await client.waitFor('__ORBITAL_PURGE__.state.game.extraction.called === true', { label: 'extraction called' });
  await snap('(() => { const g=__ORBITAL_PURGE__.state.game; g.player.x=g.lz.x-320; g.player.y=g.lz.y; })()');
  await snap('__ORBITAL_PURGE__.advanceSimulation(22.15)');
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.extraction.dropshipArrived'), true);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.status'), 'playing', 'must reach the pad to board');
  await snap('(() => { const g=__ORBITAL_PURGE__.state.game; g.player.x=g.lz.x; g.player.y=g.lz.y; })()');
  await client.waitFor("__ORBITAL_PURGE__.state.game.status === 'ended' && __ORBITAL_PURGE__.state.game.result === 'victory'", { label: 'extraction victory' });
  await client.waitFor("!document.getElementById('end-screen').classList.contains('hidden')", { timeout: 5000, label: 'after-action report' });
  await sleep(700);
  assert.equal(await snap("document.getElementById('end-title').textContent"), 'EXTRACTION COMPLETE');
  assert.match(await snap("document.getElementById('end-screen').innerText"), /SWARM KILLED[\s\S]*Drop Again/);

  console.log('REMATCH / PAUSE / MANUAL / MUTE');
  await client.clickSelector('#btn-again');
  await client.waitFor("__ORBITAL_PURGE__.state.started && __ORBITAL_PURGE__.state.game.status === 'playing' && __ORBITAL_PURGE__.state.game.time > 0.12", { label: 'rematch started' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.stats.kills'), 0);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.enemies.length'), 12);
  console.log('WEAPONS 1/2/3/4 switches four separately ammo-tracked guns and updates the HUD');
  await client.pressKey('Digit2', '2', 50);
  await client.waitFor("__ORBITAL_PURGE__.state.game.player.weapon === 'ripper'", { label: 'Ripper selected' });
  await client.waitFor("document.getElementById('weapon-name').textContent === 'MK-2 RIPPER'", { label: 'Ripper HUD name' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.ammo'), 7);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.reserve'), 42);
  assert.match(await snap("document.getElementById('weapon-icon').src"), /weapon-ripper|\.png/);
  await client.pressKey('Digit3', '3', 51);
  await client.waitFor("__ORBITAL_PURGE__.state.game.player.weapon === 'grinder'", { label: 'Grinder selected' });
  await client.waitFor("document.getElementById('weapon-name').textContent === 'M-90 GRINDER'", { label: 'Grinder HUD name' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.ammo'), 80);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.reserve'), 320);
  await client.pressKey('Digit4', '4', 52);
  await client.waitFor("__ORBITAL_PURGE__.state.game.player.weapon === 'longspur'", { label: 'Longspur selected' });
  await client.waitFor("document.getElementById('weapon-name').textContent === 'L-7 LONGSPUR'", { label: 'Longspur HUD name' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.ammo'), 8);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.reserve'), 48);
  assert.match(await snap("document.getElementById('weapon-icon').src"), /weapon-longspur/);
  assert.equal(await snap("document.getElementById('weapon-state').textContent"), 'PRECISION');
  await client.pressKey('Digit1', '1', 49);
  await client.waitFor("__ORBITAL_PURGE__.state.game.player.weapon === 'rifle'", { label: 'Rifle selected again' });
  await client.waitFor("document.getElementById('weapon-name').textContent === 'VK-7 PULSE RIFLE'", { label: 'Rifle HUD name' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.ammo'), 24);
  await client.pressKey('Escape', 'Escape', 27);
  await client.waitFor('__ORBITAL_PURGE__.state.paused === true', { label: 'paused' });
  assert.equal(await snap("document.getElementById('pause-screen').classList.contains('hidden')"), false);
  await client.clickSelector('#btn-manual-pause');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'manual'", { label: 'manual opened' });
  const manualText = await snap("document.getElementById('manual-screen').innerText");
  assert.match(manualText, /ORBITAL LANCE[\s\S]*↑ → ↓[\s\S]*EXTRACTION/);
  assert.match(manualText, /SENTINEL TURRET[\s\S]*↓ → ↑ ↓/);
  assert.match(manualText, /Burrowers[\s\S]*tunnel underground/);
  assert.match(manualText, /Pulse rifle, Ripper shotgun, Grinder chaingun, Longspur DMR/);
  assert.match(manualText, /L-7 LONGSPUR/);
  await client.clickSelector('#btn-close-manual');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === null && !document.getElementById('pause-screen').classList.contains('hidden')", { label: 'manual closed back to pause' });
  await client.clickSelector('#btn-resume');
  await client.waitFor('__ORBITAL_PURGE__.state.paused === false', { label: 'resumed' });
  await client.pressKey('KeyM', 'm', 77);
  await sleep(80);
  assert.equal(await snap('__ORBITAL_PURGE__.audio.muted'), true);
  await client.pressKey('KeyM', 'm', 77);
  await sleep(80);
  assert.equal(await snap('__ORBITAL_PURGE__.audio.muted'), false);

  console.log('CAMPAIGN operation board, campaign config, loadout and persistent Vanguard XP');
  assert.ok(await snap('__ORBITAL_PURGE__.state.profile.xp') > 0, 'first extraction should award XP');
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.wins'), 1, 'profile should record the extraction');
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.ledger.liberation.kestrel'), 25, 'standard extraction should add 25% local Kestrel liberation');
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.battleLog.length'), 1);
  assert.match(await snap("JSON.stringify(__ORBITAL_PURGE__.state.profile.battleLog[0])"), /Extraction.*KESTREL-9/);
  assert.match(await snap("localStorage.getItem('orbital-purge-profile-v2') || ''"), /"xp":\d+/);
  await client.pressKey('Escape', 'Escape', 27);
  await client.waitFor('__ORBITAL_PURGE__.state.paused === true', { label: 'paused before abort' });
  await client.clickSelector('#btn-title-pause');
  await client.waitFor("__ORBITAL_PURGE__.state.started === false && !document.getElementById('title-screen').classList.contains('hidden')", { label: 'back at title' });
  // Advance the profile enough to prove the first booster unlock in the real UI.
  await snap(`(() => { const S=__ORBITAL_PURGE__.state; S.profile.xp=Math.max(S.profile.xp,120); S.profile.runs=Math.max(S.profile.runs,1); S.profile.wins=Math.max(S.profile.wins,1); S.profile.requisition=400; S.profile.sampleBank=20; localStorage.setItem('orbital-purge-profile-v2', JSON.stringify(S.profile)); })()`);
  await client.clickSelector('#btn-start');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'second deployment board' });
  assert.match(await snap("document.getElementById('profile-rank').textContent"), /VANGUARD \/\/ LEVEL 2/);
  console.log('ARMORY buy and equip the Sable Runner using extraction Requisition');
  await client.clickSelector('#btn-armory');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'armory' && !document.getElementById('armory-screen').classList.contains('hidden')", { label: 'armory opened' });
  assert.equal(await snap("document.querySelectorAll('#armor-list [data-armor]').length"), 5);
  assert.equal(await snap("document.getElementById('armory-requisition').textContent"), '400');
  await client.clickSelector('[data-armor="runner"]');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.unlockedArmor.includes('runner') && __ORBITAL_PURGE__.state.deployment.armorId === 'runner'", { label: 'runner unlocked and equipped' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.requisition'), 320);
  assert.match(await snap("document.getElementById('armor-list').innerText"), /SABLE RUNNER[\s\S]*EQUIPPED/);
  assert.equal(await snap("document.querySelectorAll('#attachment-list [data-attachment]').length"), 4);
  assert.equal(await snap("document.querySelectorAll('#module-list [data-module]').length"), 3);
  await client.clickSelector('[data-attachment="optic"]');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.unlockedAttachments.includes('optic') && __ORBITAL_PURGE__.state.deployment.attachmentId === 'optic'", { label: 'optic attachment equipped' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.requisition'), 260);
  await client.clickSelector('[data-module="targeting"]');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.modules.includes('targeting')", { label: 'targeting module installed' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.requisition'), 200);
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.sampleBank'), 14);
  assert.match(await snap("document.getElementById('attachment-list').innerText"), /RANGE FINDER[\s\S]*EQUIPPED/);
  assert.match(await snap("document.getElementById('module-list').innerText"), /TARGETING LINK[\s\S]*INSTALLED/);
  console.log('SERVICE LEDGER claim license and weekly exchange');
  await snap('__ORBITAL_PURGE__.state.profile.merit = 12;');
  await client.clickSelector('[data-armor="runner"]');
  await client.waitFor("document.querySelector('[data-service=\"issue-muzzle\"]').disabled === false", { label: 'service rewards claimable' });
  assert.equal(await snap("document.querySelectorAll('#service-list [data-service]').length"), 7);
  await client.clickSelector('[data-service="issue-muzzle"]');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.ledgerClaimed.includes('issue-muzzle')", { label: 'service reward claimed' });
  assert.ok(await snap("__ORBITAL_PURGE__.state.profile.unlockedAttachments.includes('brake')"));
  assert.equal(await snap("document.querySelectorAll('#exchange-list [data-exchange]').length"), 3);
  await client.clickSelector('[data-exchange="sample-crate"]');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.exchange.bought.includes('sample-crate')", { label: 'weekly exchange purchase' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.requisition'), 120);
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.sampleBank'), 17);
  assert.match(await snap("document.getElementById('service-list').innerText"), /MUZZLE BRAKE LICENSE[\s\S]*CLAIMED/);
  console.log('ARMORY EXPANSION — weapon batches, acquisition routes, new armors and passives');
  await snap('__ORBITAL_PURGE__.state.profile.requisition = 600; __ORBITAL_PURGE__.state.profile.sampleBank = 30; __ORBITAL_PURGE__.state.profile.merit = 16;');
  await client.clickSelector('#btn-close-armory');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'board before armory expansion check' });
  await client.clickSelector('#btn-armory');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'armory'", { label: 'armory expansion rack open' });
  assert.equal(await snap("document.querySelectorAll('#weapon-rack [data-armory-weapon]').length"), 10);
  assert.equal(await snap("document.querySelector('[data-armory-weapon=\"pyre\"]').dataset.acquisition"), 'requisition');
  assert.equal(await snap("document.querySelector('[data-armory-weapon=\"splitfang\"]').dataset.acquisition"), 'mixed');
  assert.equal(await snap("document.querySelector('[data-armory-weapon=\"riptide\"]').dataset.acquisition"), 'service');
  assert.equal(await snap("document.querySelector('[data-armory-weapon=\"warden\"]').dataset.acquisition"), 'campaign');
  assert.equal(await snap("document.querySelector('[data-armory-weapon=\"pyre\"]').disabled"), false);
  assert.equal(await snap("document.querySelector('[data-armory-weapon=\"splitfang\"]').disabled"), false);
  assert.equal(await snap("document.querySelector('[data-armory-weapon=\"riptide\"]').disabled"), true);
  assert.equal(await snap("document.querySelector('[data-armory-weapon=\"warden\"]').disabled"), true);
  assert.equal(await snap("document.querySelectorAll('#armor-list [data-armor]').length"), 5);
  assert.ok(await snap("[...document.querySelectorAll('#armor-list [data-armor] img.armor-icon')].every(img=>img.complete && img.naturalWidth===64)"), 'five armor icons load');
  await client.clickSelector('[data-armory-weapon="pyre"]');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.unlockedWeapons.includes('pyre') && __ORBITAL_PURGE__.state.deployment.weaponId === 'pyre'", { label: 'Pyre unlocked and equipped' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.requisition'), 460);
  assert.match(await snap("document.querySelector('[data-armory-weapon=\"pyre\"]').innerText"), /C-12 PYRE CARBINE[\s\S]*EQUIPPED/);
  await client.clickSelector('[data-armory-weapon="splitfang"]');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.unlockedWeapons.includes('splitfang') && __ORBITAL_PURGE__.state.deployment.weaponId === 'splitfang'", { label: 'Splitfang unlocked with Requisition and samples' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.requisition'), 310);
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.sampleBank'), 26);
  await client.clickSelector('[data-armor="cinderVeil"]');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.unlockedArmor.includes('cinderVeil') && __ORBITAL_PURGE__.state.deployment.armorId === 'cinderVeil'", { label: 'Cinder Veil armor unlocked and equipped' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.requisition'), 200);
  assert.match(await snap("document.querySelector('[data-armor=\"cinderVeil\"]').innerText"), /CINDER VEIL[\s\S]*ASHWALKER/);
  await client.clickSelector('[data-armor="quarryWarden"]');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.unlockedArmor.includes('quarryWarden') && __ORBITAL_PURGE__.state.deployment.armorId === 'quarryWarden'", { label: 'Quarry Warden armor unlocked and equipped' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.profile.requisition'), 40);
  assert.match(await snap("document.querySelector('[data-armor=\"quarryWarden\"]').innerText"), /QUARRY WARDEN[\s\S]*LAST LEDGER/);
  await client.clickSelector('[data-service="issue-riptide"]');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.ledgerClaimed.includes('issue-riptide') && __ORBITAL_PURGE__.state.profile.unlockedWeapons.includes('riptide')", { label: 'Riptide claimed from Merit Service Ledger' });
  assert.equal(await snap("document.querySelector('[data-armory-weapon=\"riptide\"]').disabled"), false);
  await client.clickSelector('[data-armory-weapon="riptide"]');
  await client.waitFor("__ORBITAL_PURGE__.state.deployment.weaponId === 'riptide'", { label: 'Riptide equipped' });
  assert.match(await snap("document.querySelector('[data-armory-weapon=\"riptide\"]').innerText"), /T-8 RIPTIDE[\s\S]*EQUIPPED/);
  await client.clickSelector('[data-armor="runner"]');
  await client.waitFor("__ORBITAL_PURGE__.state.deployment.armorId === 'runner'", { label: 'Runner re-equipped for the later loadout checks' });
  await client.clickSelector('#btn-close-armory');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'back on board' });
  assert.match(await snap("document.getElementById('deployment-summary').innerText"), /SABLE RUNNER/);
  assert.match(await snap("document.getElementById('deployment-summary').innerText"), /RANGE FINDER[\s\S]*TARGETING LINK/);
  console.log('LEDGER local progress map, front liberation and campaign independence');
  await client.clickSelector('#btn-ledger');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'ledger' && !document.getElementById('ledger-screen').classList.contains('hidden')", { label: 'ledger opened' });
  assert.equal(await snap("document.querySelectorAll('#ledger-list [data-world]').length"), 6);
  assert.equal(await snap("document.getElementById('ledger-front').textContent"), 'KESTREL-9');
  assert.equal(await snap("document.getElementById('ledger-liberated').textContent"), '0 / 6');
  assert.match(await snap("document.getElementById('ledger-list').innerText"), /KESTREL-9[\s\S]*CONTESTED — 25%/);
  assert.match(await snap("document.getElementById('battle-log').innerText"), /Extraction — KESTREL-9/);
  assert.match(await snap("document.getElementById('directive-card').innerText"), /REWARD: \+60 XP \+80 REQ|REWARD: \+80 XP \+100 REQ/);
  assert.equal(await snap("document.querySelector('[data-world=\"anvil\"]').disabled"), true, 'the next front is locked until Kestrel is liberated');
  await snap('__ORBITAL_PURGE__.state.profile.ledger.liberation.kestrel = 100;');
  await client.clickSelector('#btn-close-ledger');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'back from ledger' });
  await client.clickSelector('#btn-ledger');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'ledger'", { label: 'ledger reopened' });
  assert.equal(await snap("document.querySelector('[data-world=\"anvil\"]').disabled"), false, 'liberating Kestrel unlocks the supply link');
  assert.match(await snap("document.getElementById('ledger-list').innerText"), /ASH VERGE[\s\S]*MORROW'S ANVIL/);
  await client.clickSelector('[data-world="anvil"]');
  await client.waitFor("__ORBITAL_PURGE__.state.profile.ledger.selected === 'anvil'", { label: 'Anvil selected as ledger focus' });
  await client.clickSelector('#btn-close-ledger');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'board after ledger selection' });
  assert.match(await snap("document.getElementById('deployment-summary').innerText"), /MORROW'S ANVIL/);
  assert.match(await snap("document.getElementById('deployment-summary').innerText"), /ASH VERGE/);
  await snap("__ORBITAL_PURGE__.state.profile.campaign.completed = ['quiet-seed','foundry-choir','ripe-chimney','fallow-crown']; __ORBITAL_PURGE__.renderDeployment();");
  await client.clickSelector('[data-deployment-campaign="fallow-crown"]');
  await client.clickSelector('[data-weapon="grinder"]');
  await client.clickSelector('[data-perk="fieldMedic"]');
  assert.match(await snap("document.getElementById('deployment-summary').innerText"), /FALLOW CROWN[\s\S]*VETERAN[\s\S]*M-90 GRINDER[\s\S]*FIELD MEDIC[\s\S]*FRENZIED BROOD/);
  await client.clickSelector('#btn-deploy');
  await client.waitFor("__ORBITAL_PURGE__.state.started && __ORBITAL_PURGE__.state.game.mission.id === 'hatch' && __ORBITAL_PURGE__.state.campaignRun.id === 'fallow-crown'", { label: 'Fallow Crown deployed' });
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.spires.length'), 4);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.spires.every((s) => s.kind === "nest")'), true);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.difficulty.id'), 'veteran');
  assert.deepEqual(await snap('__ORBITAL_PURGE__.state.game.modifierIds'), ['frenzy']);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.weapon'), 'grinder');
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.maxHp'), 115);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.stims'), 3);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.armorDef.id'), 'runner');
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.speedMult'), 1.08);
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.attachmentDef.id'), 'optic');
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.player.spreadMult'), 0.8);
  assert.ok(await snap("__ORBITAL_PURGE__.state.game.moduleIds.includes('targeting')"));
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.worldId'), 'cinder');
  assert.equal(await snap('__ORBITAL_PURGE__.state.game.biomeDef.id'), 'volcanic');
  assert.equal(await snap("document.getElementById('objective-kicker').textContent"), 'FALLOW CROWN');
  assert.equal(await snap("document.querySelectorAll('#spire-pips i').length"), 4);
  assert.equal(await snap("document.getElementById('objective-text').textContent"), '4 NESTS REMAIN');
  await client.pressKey('Digit5', '5', 53);
  await client.waitFor("__ORBITAL_PURGE__.state.game.player.weapon === 'pyre' && document.getElementById('weapon-name').textContent === 'C-12 PYRE CARBINE'", { label: 'Digit5 selects the owned Pyre Carbine' });
  await client.pressKey('Digit6', '6', 54);
  await client.waitFor("__ORBITAL_PURGE__.state.game.player.weapon === 'splitfang' && document.getElementById('weapon-name').textContent === 'R-5 SPLITFANG'", { label: 'Digit6 selects the owned Splitfang' });
  await client.pressKey('Digit3', '3', 53);
  await client.waitFor("__ORBITAL_PURGE__.state.game.player.weapon === 'grinder'", { label: 'Digit3 returns to Grinder' });
  await snap('__ORBITAL_PURGE__.advanceSimulation(0.3)');

  console.log('CAMPAIGN FALLOW CROWN — four missions, unlocks, ending, credits and attribution');
  await snap('__ORBITAL_PURGE__.state.profile.campaign.completed = []; __ORBITAL_PURGE__.renderDeployment();');
  await client.clickSelector('#btn-pause');
  await client.waitFor("__ORBITAL_PURGE__.state.paused === true", { label: 'pause before campaign' });
  await client.clickSelector('#btn-title-pause');
  await client.waitFor("__ORBITAL_PURGE__.state.started === false && !document.getElementById('title-screen').classList.contains('hidden')", { label: 'title before campaign' });
  await client.clickSelector('#btn-credits-title');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'credits'", { label: 'credits from title' });
  assert.match(await snap("document.getElementById('credits-screen').innerText"), /Credits & attribution[\s\S]*PIXELLAB[\s\S]*Helldivers Wiki[\s\S]*MIT license/);
  await client.clickSelector('#btn-close-credits');
  await client.waitFor("!document.getElementById('title-screen').classList.contains('hidden')", { label: 'title after credits' });
  await client.clickSelector('#btn-start');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'campaign board' });
  await client.clickSelector('#btn-campaign');
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'campaign'", { label: 'campaign dossier opened' });
  assert.equal(await snap("document.getElementById('campaign-filed').innerText"), '0 / 4');
  assert.deepEqual(await snap("[...document.querySelectorAll('[data-campaign-mission]')].map(b=>b.disabled)"), [false, true, true, true]);
  assert.match(await snap("document.getElementById('campaign-screen').innerText"), /CAMPAIGN I \/\/ FALLOW CROWN[\s\S]*QUIET SEED[\s\S]*THE FOUNDRY CHOIR[\s\S]*RIPE CHIMNEY[\s\S]*FALLOW CROWN/);
  assert.match(await snap("document.getElementById('campaign-mission-detail').innerText"), /BRIEFING[\s\S]*Clear three Brood Spires above the bleeding seam\.[\s\S]*OBJECTIVES[\s\S]*Destroy 3 Brood Spires above the bleeding seam\.[\s\S]*Reach the landing ring and extract\./);
  assert.equal(await snap("document.querySelector('.campaign-key-art').naturalWidth"), 512, 'campaign key art should load');
  assert.equal(await snap("document.querySelectorAll('.campaign-mission-icon').length"), 4, 'four campaign mission icons');
  assert.ok(await snap("[...document.querySelectorAll('.campaign-mission-icon')].every(img => img.naturalWidth === 64)"));
  assert.equal(await snap("__ORBITAL_PURGE__.state.renderer.assets.crownRootNest.naturalWidth"), 128, 'Crown root-nest sprite should load');
  const campaignMissions = [
    { id: 'quiet-seed', title: 'QUIET SEED', missionId: 'purge' },
    { id: 'foundry-choir', title: 'THE FOUNDRY CHOIR', missionId: 'uplink' },
    { id: 'ripe-chimney', title: 'RIPE CHIMNEY', missionId: 'recovery' },
    { id: 'fallow-crown', title: 'FALLOW CROWN', missionId: 'hatch' },
  ];
  for (let index = 0; index < campaignMissions.length; index++) {
    const campaignMission = campaignMissions[index];
    if (index > 0) {
      assert.match(await snap("document.getElementById('campaign-progress').innerText"), new RegExp(`${index} / 4`), 'board progress reflects completed missions');
      await client.clickSelector('#btn-campaign');
      await client.waitFor("__ORBITAL_PURGE__.state.modal === 'campaign'", { label: `campaign dossier before ${campaignMission.id}` });
      assert.equal(await snap("document.getElementById('campaign-filed').innerText"), `${index} / 4`);
      assert.equal(await snap(`document.querySelector('[data-campaign-mission="${campaignMission.id}"]').disabled`), false, `${campaignMission.id} should be unlocked`);
      assert.equal(await snap(`document.querySelector('[data-campaign-mission="${campaignMissions[index - 1].id}"] .campaign-card-state').innerText`), 'COMPLETE');
    }
    await client.clickSelector(`[data-campaign-deploy="${campaignMission.id}"]`);
    await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: `${campaignMission.id} on board` });
    assert.equal(await snap('__ORBITAL_PURGE__.state.deployment.campaignMissionId'), campaignMission.id);
    assert.match(await snap("document.getElementById('mission-list').innerText"), new RegExp(campaignMission.title), 'campaign mission title replaces the base mission list on the board');
    assert.match(await snap("document.getElementById('deployment-summary').innerText"), new RegExp(campaignMission.title), 'deployment summary names the campaign mission');
    assert.equal(await snap("document.querySelectorAll('#mission-list [data-deployment-campaign]').length"), 4, 'the board lists the four campaign missions');
    assert.equal(await snap("document.querySelector('#mission-list [data-deployment-campaign].is-selected')?.dataset.deploymentCampaign"), campaignMission.id, 'the chosen campaign mission is selected on the board');
    assert.ok(await snap("[...document.querySelectorAll('#difficulty-list [data-difficulty]')].every(b => b.disabled)"), 'campaign mission fixes difficulty');
    assert.ok(await snap("[...document.querySelectorAll('#modifier-list [data-modifier]')].every(b => b.disabled)"), 'campaign mission fixes modifiers');
    assert.match(await snap("document.getElementById('campaign-strip').innerText"), new RegExp(`${campaignMission.title}`));
    await client.clickSelector('#btn-deploy');
    await client.waitFor(`__ORBITAL_PURGE__.state.started && __ORBITAL_PURGE__.state.game.time > 0.3 && __ORBITAL_PURGE__.state.campaignRun?.id === ${JSON.stringify(campaignMission.id)}`, { label: `${campaignMission.id} deployed` });
    assert.equal(await snap('__ORBITAL_PURGE__.state.game.mission.id'), campaignMission.missionId);
    await snap(`(() => { const g=__ORBITAL_PURGE__.state.game; g.enemies=[]; g.waveTimer=99999; g._spawnAmbientWave=()=>{ g.waveTimer=99999; }; for(const s of g.spires){ if(!s.alive) continue; if(s.kind==='cache') g._collectCache(s); else if(s.kind==='uplink') g._completeUplink(s); else g._damageSpire(s,9999,'campaign-e2e'); } g.enemies=[]; g._spawnAmbientWave=()=>{ g.waveTimer=99999; }; g.waveTimer=99999; for(const d of ['up','up','down','down']) g.inputArrow(d); g.player.x=g.lz.x; g.player.y=g.lz.y; __ORBITAL_PURGE__.advanceSimulation(22.2); g.player.x=g.lz.x; g.player.y=g.lz.y; __ORBITAL_PURGE__.advanceSimulation(0.6); })()`);
    await client.waitFor("__ORBITAL_PURGE__.state.game.status === 'ended'", { label: `${campaignMission.id} ends` });
    await sleep(850);
    assert.equal(await snap('__ORBITAL_PURGE__.state.game.result'), 'victory');
    assert.ok(await snap(`__ORBITAL_PURGE__.state.profile.campaign.completed.includes(${JSON.stringify(campaignMission.id)})`));
    assert.ok(await snap("document.getElementById('end-memo').innerText.length > 0"), `${campaignMission.id} should show its after-action memorandum`);
    if (index < campaignMissions.length - 1) {
      assert.equal(await snap("document.getElementById('campaign-ending').classList.contains('hidden')"), true, 'non-final missions must not show the campaign ending');
      await client.clickSelector('#btn-title-end');
      await client.waitFor("__ORBITAL_PURGE__.state.started === false", { label: `title after ${campaignMission.id}` });
      await client.clickSelector('#btn-start');
      await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: `board after ${campaignMission.id}` });
    } else {
      await client.waitFor("!document.getElementById('campaign-ending').classList.contains('hidden')", { label: 'campaign ending' });
      assert.equal(await snap("document.getElementById('ending-title').innerText"), 'THE LEDGER REMAINS OPEN');
      assert.equal(await snap("document.getElementById('ending-art').naturalWidth"), 512, 'campaign ending art should load');
      assert.match(await snap("document.getElementById('ending-copy').innerText"), /The Crown is ash[\s\S]*Spores carry memory[\s\S]*The Ledger has no column/);
      await client.clickSelector('#btn-ending-credits');
      await client.waitFor("__ORBITAL_PURGE__.state.modal === 'credits'", { label: 'credits from ending' });
      assert.match(await snap("document.getElementById('credits-screen').innerText"), /Credits & attribution[\s\S]*PIXELLAB[\s\S]*1174\.06682[\s\S]*Helldivers Wiki[\s\S]*MIT license[\s\S]*no third-party recordings/);
      await client.clickSelector('#btn-close-credits');
      await client.waitFor("__ORBITAL_PURGE__.state.modal === 'ending'", { label: 'ending after credits' });
      await client.clickSelector('#btn-ending-continue');
      await client.waitFor("document.getElementById('campaign-ending').classList.contains('hidden') && !document.getElementById('end-screen').classList.contains('hidden')", { label: 'after-action after ending' });
      assert.match(await snap("document.getElementById('end-memo').innerText"), /The Crown is down[\s\S]*Projected drift: Tallow Gate/);
      await client.clickSelector('#btn-title-end');
      await client.waitFor("__ORBITAL_PURGE__.state.started === false", { label: 'title after campaign ending' });
      await client.clickSelector('#btn-start');
      await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'board after campaign' });
      assert.match(await snap("document.getElementById('campaign-progress').innerText"), /4 \/ 4[\s\S]*CAMPAIGN COMPLETE/, 'board shows completed campaign');
      assert.ok(await snap("__ORBITAL_PURGE__.state.profile.unlockedWeapons.includes('warden')"), 'campaign completion awards the X-9 Gravewarden');
      await client.clickSelector('#btn-campaign');
      await client.waitFor("__ORBITAL_PURGE__.state.modal === 'campaign'", { label: 'completed campaign dossier' });
      assert.equal(await snap("document.getElementById('campaign-filed').innerText"), '4 / 4');
      assert.deepEqual(await snap("[...document.querySelectorAll('.campaign-mission-card .campaign-card-state')].map(e=>e.innerText)"), ['COMPLETE', 'COMPLETE', 'COMPLETE', 'COMPLETE']);
      assert.deepEqual(await snap("[...document.querySelectorAll('[data-campaign-mission]')].map(b=>b.disabled)"), [false, false, false, false]);
      await client.clickSelector('#btn-close-campaign');
      await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'board before Gravewarden claim' });
      await client.clickSelector('#btn-armory');
      await client.waitFor("__ORBITAL_PURGE__.state.modal === 'armory'", { label: 'armory after campaign reward' });
      assert.equal(await snap("document.querySelector('[data-armory-weapon=\"warden\"]').disabled"), false, 'campaign reward weapon becomes selectable');
      await client.clickSelector('[data-armory-weapon="warden"]');
      await client.waitFor("__ORBITAL_PURGE__.state.deployment.weaponId === 'warden'", { label: 'Gravewarden equipped from campaign reward' });
      assert.match(await snap("document.querySelector('[data-armory-weapon=\"warden\"]').innerText"), /X-9 GRAVEWARDEN[\s\S]*EQUIPPED/);
    }
  }

  assert.deepEqual(errors, [], 'browser log should be clean');
  console.log('PASS    Orbital Purge interactive browser smoke test');
}

try { await main(); }
catch (error) {
  failed = true; console.error(error?.stack || error);
  try { if (client) await client.screenshot(path.join(os.tmpdir(), 'orbital-purge-e2e-failure.png')); } catch {}
} finally {
  try { client?.close(); } catch {}
  if (chrome?.pid) {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
    else chrome.kill('SIGTERM');
  }
  try { server?.kill(); } catch {}
  await sleep(250);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
}
if (failed) process.exit(1);
