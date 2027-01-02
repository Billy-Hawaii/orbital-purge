#!/usr/bin/env node
// Real-browser validation for the four redesigned mission battlefields.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CdpClient } from './cdp-client.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIVE_URL = process.env.MAPS_E2E_URL || null;
const PORT = Number(process.env.MAPS_E2E_HTTP_PORT || 4193);
const CDP_PORT = Number(process.env.MAPS_E2E_CDP_PORT || 9371);
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.error('No Chrome/Edge executable found. Set CHROME_PATH.'); process.exit(2); }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'orbital-purge-maps-e2e-'));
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
  const extraQuery = process.env.MAPS_E2E_QUERY ? '&' + process.env.MAPS_E2E_QUERY : '';
  const isoTest = !extraQuery.includes('topdown=1');
  const shotSuffix = isoTest ? '-iso' : '';
  await client.navigate((LIVE_URL ? `${LIVE_URL}${LIVE_URL.includes('?') ? '&' : '?'}seed=12345` : `http://127.0.0.1:${PORT}/?seed=12345`) + extraQuery);
  await client.waitFor('window.__ORBITAL_PURGE__ && document.readyState === "complete"', { label: 'boot', timeout: 20000 });
  await sleep(500);
  if (isoTest) {
    const settings0 = await snap("(() => { const r=__ORBITAL_PURGE__.state.renderer; return {qualitySelects:document.querySelectorAll('.quality-select').length,shakeInputs:document.querySelectorAll('.shake-toggle').length,quality:r.quality,stride:r.particleStride,shake:r.screenShakeEnabled}; })()");
    assert.equal(settings0.qualitySelects, 2, 'graphics selects present on title and pause'); assert.equal(settings0.shakeInputs, 2, 'screen-shake checkboxes present');
    assert.equal(settings0.quality, 'high'); assert.equal(settings0.stride, 1); assert.equal(settings0.shake, true);
    const settingsApplied = await snap("(() => { const q=document.querySelector('#title-screen .quality-select'); q.value='performance'; q.dispatchEvent(new Event('change',{bubbles:true})); const s=document.querySelector('#title-screen .shake-toggle'); s.checked=false; s.dispatchEvent(new Event('change',{bubbles:true})); const r=__ORBITAL_PURGE__.state.renderer, p=__ORBITAL_PURGE__.state.profile.settings; return {quality:r.quality,stride:r.particleStride,shake:r.screenShakeEnabled,profile:p,ui:[...document.querySelectorAll('.quality-select')].map(x=>x.value),checks:[...document.querySelectorAll('.shake-toggle')].map(x=>x.checked)}; })()");
    assert.equal(settingsApplied.quality, 'performance'); assert.equal(settingsApplied.stride, 3); assert.equal(settingsApplied.shake, false);
    assert.deepEqual(settingsApplied.profile, {quality:'performance',screenShake:false}); assert.ok(settingsApplied.ui.every(v=>v==='performance')); assert.ok(settingsApplied.checks.every(v=>v===false));
    const settingsRestored = await snap("(() => { const q=document.querySelector('#title-screen .quality-select'); q.value='high'; q.dispatchEvent(new Event('change',{bubbles:true})); const s=document.querySelector('#title-screen .shake-toggle'); s.checked=true; s.dispatchEvent(new Event('change',{bubbles:true})); return __ORBITAL_PURGE__.state.renderer.quality; })()");
    assert.equal(settingsRestored, 'high');
  }
  await snap('__ORBITAL_PURGE__.setTesterMode(true)');
  const missions = [
    { id: 'quiet-seed', layout: 'bleeding-seam', map: 'BLEEDING SEAM', terrain: ['highGround', 'road'], structure: ['mineworks', 'pump-house', 'bunker'], enemy: 12, patrol: 3 },
    { id: 'foundry-choir', layout: 'bellworks', map: 'BELLWORKS', terrain: ['road', 'highGround'], structure: ['foundry-hall', 'boiler-house', 'annex', 'gatehouse', 'cargo-cover'], enemy: 13, patrol: 2 },
    { id: 'ripe-chimney', layout: 'caldera-cistern', map: 'CALDERA CISTERN', terrain: ['channel', 'bridge', 'highGround'], structure: ['pump-house', 'cistern', 'survey-post'], enemy: 12, patrol: 4 },
    { id: 'fallow-crown', layout: 'crown-rootworks', map: 'CROWN ROOTWORKS', terrain: ['highGround', 'channel', 'bridge'], structure: ['root-wall', 'crown-core', 'root-bastion'], enemy: 13, patrol: 2 },
  ];
  for (const m of missions) {
    await snap(`(() => { const S=__ORBITAL_PURGE__.state; S.deployment.campaignMissionId=${JSON.stringify(m.id)}; S.deployment.weaponId='rifle'; S.deployment.armorId='vanguard'; __ORBITAL_PURGE__.startMatch({silent:true}); })()`);
    await client.waitFor(`__ORBITAL_PURGE__.state.started && __ORBITAL_PURGE__.state.campaignRun?.id === ${JSON.stringify(m.id)} && __ORBITAL_PURGE__.state.game.time > 0.2`, { label: m.id + ' started' });
    const info = await snap("(() => { const S=__ORBITAL_PURGE__.state, g=S.game, w=g.world; return {width:w.width,height:w.height,layout:w.layoutId,mapName:w.mapName,zoom:S.renderer.zoom,mapCanvasWidth:(S.renderer.isoMap||S.renderer.map).width,structures:w.structures.length,terrain:[...new Set(w.terrain.map(z=>z.kind))],structureTypes:[...new Set(w.structures.map(s=>s.type))],enemies:g.enemies.length,patrols:g.enemies.filter(e=>e.patrol).length,anchors:w.objectiveAnchors.length,wavePlan:w.wavePlan.style,lz:{x:w.lz.x,y:w.lz.y}}; })()");
    console.log(m.id, JSON.stringify(info));
    assert.equal(info.width, 3600); assert.equal(info.height, 2400);
    assert.equal(info.layout, m.layout); assert.equal(info.mapName, m.map);
    if (isoTest) assert.ok(info.zoom >= 0.42 && info.zoom <= 0.68, 'adaptive isometric camera zoom');
    else assert.ok(info.zoom >= 0.72 && info.zoom <= 0.86, 'adaptive large-map camera zoom');
    if (isoTest) { assert.equal(info.mapCanvasWidth, 6000); assert.equal(await snap("__ORBITAL_PURGE__.state.renderer.map"), null, 'iso mode skips old topdown map build'); } else assert.equal(info.mapCanvasWidth, 3600);
    assert.equal(info.anchors, m.id === 'quiet-seed' || m.id === 'foundry-choir' ? 3 : 4);
    assert.deepEqual([...info.terrain].sort(), [...m.terrain].sort());
    for (const type of m.structure) assert.ok(info.structureTypes.includes(type), m.id + ' has ' + type);
    assert.equal(info.enemies, m.enemy);
    assert.equal(info.patrols, m.patrol);
    assert.ok(info.wavePlan);
    if (isoTest) {
      const rt = await snap("(() => { const r=__ORBITAL_PURGE__.state.renderer; const s=r.worldToScreen(1040,1430); const w=r.screenToWorld(s.x,s.y); return {iso:r.isoMode,dx:w.x-1040,dy:w.y-1430,zoom:r.zoom}; })()");
      assert.equal(rt.iso, true, 'iso URL flag enters isometric renderer mode');
      assert.ok(Math.abs(rt.dx) < 1e-6 && Math.abs(rt.dy) < 1e-6, 'iso worldToScreen/screenToWorld round trip');
      const packInfo = await snap("(() => { const ia=__ORBITAL_PURGE__.state.renderer.isoActors||{}; return {keys:Object.keys(ia).sort(),playerW:ia.player?.atlas?.naturalWidth||0,playerDirs:ia.player?.dirs?.length||0,enemyDirs:ia.skitter?.dirs?.length||0}; })()");
      assert.deepEqual(packInfo.keys, ['brute','burrower','player','shrieker','skitter','spitter'], 'six iso actor packs loaded as image objects');
      assert.equal(packInfo.playerW, 1024); assert.equal(packInfo.playerDirs, 8); assert.equal(packInfo.enemyDirs, 4);
      await snap("(() => { const r=__ORBITAL_PURGE__.state.renderer; window.__actorDraw={}; if(!r.__origDrawCharacter){ r.__origDrawCharacter=r._drawCharacter.bind(r); r._drawCharacter=function(ctx,key,e,x,y,size,alpha){ const ok=r.__origDrawCharacter(ctx,key,e,x,y,size,alpha); if(ok) window.__actorDraw[key]=(window.__actorDraw[key]||0)+1; return ok; }; } })()");
      await sleep(350);
      const actorDraw = await snap('window.__actorDraw || {}');
      assert.ok((actorDraw.player||0) > 0, 'iso player atlas actually drawn (not silently skipped)');
      const normalLight = await snap("(() => { const r=__ORBITAL_PURGE__.state.renderer; const light=r._playerLightDirection(r.game.player); return {floors:Object.keys(r.normalAssets.floor||{}).length,floorW:r.normalAssets.floor?.[r.game.world.layoutId]?.image?.naturalWidth||0,playerW:r.normalAssets.playerIdle?.image?.naturalWidth||0,litCache:r._floorNormalLit.size,playerOverlays:r._playerNormalOverlays?.length||0,lightIdx:light?.idx,lightStrength:light?.strength}; })()");
      assert.equal(normalLight.floors, 4, 'four OpenGL iso floor normal strips loaded');
      assert.equal(normalLight.floorW, 128); assert.equal(normalLight.playerW, 2048);
      assert.ok(normalLight.litCache >= 1, 'normal-map floor lighting overlay was built');
      assert.equal(normalLight.playerOverlays, 32, '32 player-idle normal-light overlay frames built (8 dirs x 4 frames)');
      assert.ok(Number.isInteger(normalLight.lightIdx) && normalLight.lightIdx >= 0 && normalLight.lightIdx < 8, 'dynamic light direction quantized to 8-way normal response');
      assert.ok(normalLight.lightStrength > 0.3, 'ambient/dynamic light strength active');
      const statePolicy = await snap("(() => { const r=__ORBITAL_PURGE__.state.renderer, pack=r.isoActors.player; const base={hitAnimTimer:0,defendAnimTimer:0}; return {movingShooting:r._resolveActorState(pack,'player',{...base,moving:true,attackAnimTimer:0.6,attackAnimStart:r.game.time},true).state, standingShooting:r._resolveActorState(pack,'player',{...base,moving:false,attackAnimTimer:0.6,attackAnimStart:r.game.time},false).state, moving:r._resolveActorState(pack,'player',{...base,moving:true,attackAnimTimer:0},true).state}; })()");
      assert.equal(statePolicy.movingShooting, 'move', 'walking + firing keeps walk animation instead of standing attack pose');
      assert.equal(statePolicy.standingShooting, 'attack', 'stationary firing still plays attack animation');
      assert.equal(statePolicy.moving, 'move', 'walking uses move animation');
      const vfx = await snap("(() => { const v=__ORBITAL_PURGE__.state.renderer.vfxAssets; return {orbital:v.orbitalIso?.frames?.length||0,ichor:v.ichorIso?.frames?.length||0,gore:v.goreIso?.frames?.length||0,blood:v.bloodIso?.frames?.length||0}; })()");
      assert.deepEqual(vfx, {orbital:29,ichor:24,gore:32,blood:24}, 'four isometric VFX sheets loaded with expected frames');
      const terrain = await snap("(() => { const r=__ORBITAL_PURGE__.state.renderer; return {floor:!!r.isoFloor,map:!!r.isoMap,ow:r.isoMap?.width,oh:r.isoMap?.height,zones:__ORBITAL_PURGE__.state.game.world.terrain.length}; })()");
      assert.equal(terrain.floor, true, 'isometric floor canvas built');
      assert.equal(terrain.map, true, 'precomposed isometric map built');
      assert.equal(terrain.ow, 6000); assert.equal(terrain.oh, 3000); assert.ok(terrain.zones > 0);
    }
    // Capture a representative objective viewport for visual review/documentation.
    const viewpoint = { 'quiet-seed': [1040, 1430], 'foundry-choir': [1800, 1020], 'ripe-chimney': [1800, 1150], 'fallow-crown': [1800, 1210] }[m.id];
    await snap(`(() => { const g=__ORBITAL_PURGE__.state.game; g.enemies=[]; g.waveTimer=99999; g._spawnAmbientWave=()=>{g.waveTimer=99999;}; g.player.x=${viewpoint[0]}; g.player.y=${viewpoint[1]}; })()`);
    await sleep(850);
    const shot = path.join(ROOT, 'captures', `map-${m.layout}${shotSuffix}.png`);
    await client.screenshot(shot);
    assert.ok(fs.existsSync(shot) && fs.statSync(shot).size > 20000, 'map capture written');
    if (isoTest && m.id === 'quiet-seed') {
      await snap("__ORBITAL_PURGE__.state.renderer.debugFootprints = true"); await sleep(250);
      const dbgShot = path.join(ROOT, 'captures', 'map-bleeding-seam-iso-footprints.png');
      await client.screenshot(dbgShot); assert.ok(fs.existsSync(dbgShot) && fs.statSync(dbgShot).size > 20000, 'iso footprint debug capture written');
      await snap("__ORBITAL_PURGE__.state.renderer.debugFootprints = false"); await sleep(120);
    }
    // Elevation boundary / gate close-up for cliff tileset and stair review.
    const boundary = { 'quiet-seed': [1040, 1565], 'foundry-choir': [1500, 650], 'ripe-chimney': [2070, 720], 'fallow-crown': [1800, 1885] }[m.id];
    await snap(`(() => { const g=__ORBITAL_PURGE__.state.game; g.player.x=${boundary[0]}; g.player.y=${boundary[1]}; })()`);
    await sleep(550);
    const cliffShot = path.join(ROOT, 'captures', `map-${m.layout}-cliff${shotSuffix}.png`);
    await client.screenshot(cliffShot);
    assert.ok(fs.existsSync(cliffShot) && fs.statSync(cliffShot).size > 20000, 'cliff boundary capture written');
  }
  assert.deepEqual(errors, [], 'browser log should be clean');
  console.log('PASS    All four redesigned mission maps load with distinct terrain, structures, garrisons and camera/minimap support');
}

main().catch((error) => { failed = true; console.error(error?.stack || error); }).finally(async () => {
  try { client?.close(); } catch {}
  if (chrome?.pid) spawnSync('taskkill', ['/pid', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
  try { server?.kill(); } catch {}
  await sleep(200);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  process.exitCode = failed ? 1 : 0;
});
