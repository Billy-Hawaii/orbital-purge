#!/usr/bin/env node
// Targeted real-browser validation: every new weapon fires through mouse input,
// applies its mechanic in the live simulation, and both new armors apply passives.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CdpClient } from './cdp-client.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIVE_URL = process.env.ARMORY_E2E_URL || null;
const PORT = Number(process.env.ARMORY_E2E_HTTP_PORT || 4191);
const CDP_PORT = Number(process.env.ARMORY_E2E_CDP_PORT || 9369);
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.error('No Chrome/Edge executable found. Set CHROME_PATH.'); process.exit(2); }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'orbital-purge-armory-play-'));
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
  client.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push('LOG: ' + e.entry.text + (e.entry.url ? ' [' + e.entry.url + ']' : '')); });
  const snap = (expr) => client.evaluate(expr);
  const pagePoint = async (wx, wy) => client.evaluate(`(() => { const S=__ORBITAL_PURGE__.state; const p=S.renderer.worldToScreen(${wx},${wy}); const r=document.getElementById('game-canvas').getBoundingClientRect(); return {x:p.x+r.left,y:p.y+r.top}; })()`);
  const fireHold = async (target, ms) => {
    const pt = await pagePoint(target.x, target.y);
    await client.mouseMove(pt.x, pt.y);
    await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', buttons: 1, clickCount: 1 });
    await sleep(ms);
    await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', buttons: 0, clickCount: 1 });
    await sleep(140);
  };

  await client.navigate(LIVE_URL ? `${LIVE_URL}${LIVE_URL.includes('?') ? '&' : '?'}seed=24680` : `http://127.0.0.1:${PORT}/?seed=24680`);
  await client.waitFor('window.__ORBITAL_PURGE__ && document.readyState === "complete"', { label: 'boot', timeout: 20000 });
  await sleep(600);
  await snap("document.getElementById('btn-start').click()");
  await client.waitFor("__ORBITAL_PURGE__.state.modal === 'deployment'", { label: 'board' });

  const WEAPONS = ['rifle', 'ripper', 'grinder', 'longspur', 'pyre', 'splitfang', 'riptide', 'warden', 'arcloom', 'railspike', 'rimecaster', 'anchor'];
  const ARMORS = ['vanguard', 'runner', 'bulwark', 'cinderVeil', 'quarryWarden'];
  async function play(weaponId, armorId, setup) {
    await snap(`(() => { const S=__ORBITAL_PURGE__.state; S.profile.unlockedWeapons=${JSON.stringify(WEAPONS)}; S.profile.unlockedArmor=${JSON.stringify(ARMORS)}; S.profile.weaponId=${JSON.stringify(weaponId)}; S.profile.armorId=${JSON.stringify(armorId)}; S.deployment.weaponId=${JSON.stringify(weaponId)}; S.deployment.armorId=${JSON.stringify(armorId)}; __ORBITAL_PURGE__.startMatch({silent:true}); })()`);
    await client.waitFor(`__ORBITAL_PURGE__.state.started && __ORBITAL_PURGE__.state.game.time > 0.25 && __ORBITAL_PURGE__.state.game.player.weapon === ${JSON.stringify(weaponId)}`, { label: `${weaponId} started` });
    await snap(`(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; g.waveTimer=99999; g._spawnAmbientWave=()=>{g.waveTimer=99999;}; g.enemies=[]; g.acidShots=[]; g.projectiles=[]; g.vfx=[]; p.hp=p.maxHp; p.angle=0; g.aim.x=p.x+200; g.aim.y=p.y; return ${setup}; })()`);
    await sleep(120);
  }

  console.log('PYRE    real mouse hold ignites a Brute; Cinder Veil passives active');
  await play('pyre', 'cinderVeil', `(() => { const e=__ORBITAL_PURGE__.state.game.spawnEnemy('brute', __ORBITAL_PURGE__.state.game.player.x+100, __ORBITAL_PURGE__.state.game.player.y, {alerted:false}); e.attackTimer=99; e.chargeCooldown=99; return {id:e.id,x:e.x,y:e.y}; })()`);
  const pyreTarget = await snap("(() => { const e=__ORBITAL_PURGE__.state.game.enemies[0]; return {id:e.id,x:e.x,y:e.y}; })()");
  await snap(`(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; g.setAim(${pyreTarget.x},${pyreTarget.y}); p.angle=Math.atan2(${pyreTarget.y}-p.y,${pyreTarget.x}-p.x); })()`);
  await fireHold(pyreTarget, 280);
  const pyreResult = await snap("(() => { const g=__ORBITAL_PURGE__.state.game, e=g.enemies.find(e=>e.id===g.enemies[0].id), p=g.player; return {shots:g.stats.shotsFired,ammo:p.ammo,hp:e?.hp??0,burn:e?.burnTimer??0,armor:p.armorDef.id,speed:p.speedMult,reload:p.reloadMult,spread:p.spreadMult,hud:document.getElementById('weapon-name').textContent,iconWidth:document.getElementById('weapon-icon').naturalWidth}; })()");
  console.log('        Pyre', JSON.stringify({ shots: pyreResult.shots, ammo: pyreResult.ammo, hp: pyreResult.hp, burn: pyreResult.burn, armor: pyreResult.armor }));
  assert.ok(pyreResult.shots > 0, 'Pyre fires via real mouse hold');
  assert.ok(pyreResult.ammo < 32, 'Pyre spends ammo');
  assert.ok(pyreResult.hp < 240, 'Pyre damages the Brute');
  assert.ok(pyreResult.burn > 0, 'Pyre sets a live burn timer');
  assert.equal(pyreResult.hud, 'C-12 PYRE CARBINE');
  assert.equal(pyreResult.iconWidth, 64, 'Pyre HUD icon loads');
  assert.equal(pyreResult.armor, 'cinderVeil');
  assert.equal(pyreResult.speed, 1.1);
  assert.equal(pyreResult.reload, 0.9);
  assert.equal(pyreResult.spread, 0.92);
  const hpBefore = pyreResult.hp;
  await sleep(700);
  assert.ok(await snap("(() => { const e=__ORBITAL_PURGE__.state.game.enemies[0]; return (e?.hp ?? 0) < " + hpBefore + " || !e?.alive; })()"), 'Pyre burn keeps damaging after release');

  console.log('SPLITFANG real click pierces three lined-up Skitters');
  await play('splitfang', 'vanguard', `(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; for(const dx of [0,48,96]) { const e=g.spawnEnemy('skitter',p.x+110+dx,p.y,{alerted:false}); e.attackTimer=99; } return true; })()`);
  const splitTarget = await snap("(() => { const e=__ORBITAL_PURGE__.state.game.enemies[0]; return {x:e.x,y:e.y}; })()");
  await snap(`(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; g.setAim(${splitTarget.x},${splitTarget.y}); p.angle=Math.atan2(${splitTarget.y}-p.y,${splitTarget.x}-p.x); })()`);
  await fireHold(splitTarget, 80);
  await sleep(350);
  const splitResult = await snap("(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; return {shots:g.stats.shotsFired,ammo:p.ammo,kills:g.stats.kills,hud:document.getElementById('weapon-name').textContent,iconWidth:document.getElementById('weapon-icon').naturalWidth}; })()");
  console.log('        Splitfang', JSON.stringify(splitResult));
  assert.equal(splitResult.shots, 1, 'semi-auto Splitfang fires one round per click');
  assert.equal(splitResult.ammo, 5);
  assert.equal(splitResult.kills, 3, 'one Splitfang projectile pierces and kills all three Skitters');
  assert.equal(splitResult.hud, 'R-5 SPLITFANG');
  assert.equal(splitResult.iconWidth, 64, 'Splitfang HUD icon loads');

  console.log('RIPTIDE real mouse hold sprays; 40-round magazine and HUD work');
  await play('riptide', 'runner', `(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; const e=g.spawnEnemy('brute',p.x+100,p.y,{alerted:false}); e.attackTimer=99; e.chargeCooldown=99; return {x:e.x,y:e.y}; })()`);
  const riptideTarget = await snap("(() => { const g=__ORBITAL_PURGE__.state.game, e=g.enemies[0], p=g.player; g.setAim(e.x,e.y); p.angle=Math.atan2(e.y-p.y,e.x-p.x); return {x:e.x,y:e.y}; })()");
  await fireHold(riptideTarget, 300);
  const riptideResult = await snap("(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player, e=g.enemies[0]; return {shots:g.stats.shotsFired,ammo:p.ammo,hp:e?.hp??0,hud:document.getElementById('weapon-name').textContent,iconWidth:document.getElementById('weapon-icon').naturalWidth,speed:p.speedMult}; })()");
  console.log('        Riptide', JSON.stringify(riptideResult));
  assert.ok(riptideResult.shots >= 3, 'Riptide fires automatically while mouse held');
  assert.ok(riptideResult.ammo < 40);
  assert.ok(riptideResult.hp < 240);
  assert.equal(riptideResult.hud, 'T-8 RIPTIDE');
  assert.equal(riptideResult.iconWidth, 64, 'Riptide HUD icon loads');
  assert.equal(riptideResult.speed, 1.08);

  console.log('WARDEN real click detonates splash; Quarry Warden HP and passive work');
  await play('warden', 'quarryWarden', `(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; g.spawnEnemy('skitter',p.x+100,p.y,{alerted:false}).attackTimer=99; const n=g.spawnEnemy('skitter',p.x+138,p.y+22,{alerted:false}); n.attackTimer=99; return true; })()`);
  const wardenTarget = await snap("(() => { const g=__ORBITAL_PURGE__.state.game, e=g.enemies[0], p=g.player; g.setAim(e.x,e.y); p.angle=Math.atan2(e.y-p.y,e.x-p.x); return {x:e.x,y:e.y}; })()");
  await fireHold(wardenTarget, 80);
  const wardenResult = await snap("(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; return {shots:g.stats.shotsFired,ammo:p.ammo,kills:g.stats.kills,vfx:g.vfx.filter(v=>v.kind==='grenadeExplosion').length,hud:document.getElementById('weapon-name').textContent,iconWidth:document.getElementById('weapon-icon').naturalWidth,maxHp:p.maxHp,hp:p.hp,armor:p.armorDef.id,damageTaken:p.damageTakenMult,speed:p.speedMult}; })()");
  console.log('        Warden', JSON.stringify(wardenResult));
  assert.equal(wardenResult.shots, 1, 'semi-auto Warden fires one round per click');
  assert.equal(wardenResult.ammo, 3);
  assert.equal(wardenResult.kills, 2, 'Gravewarden direct hit and splash kill both Skitters');
  assert.ok(wardenResult.vfx >= 1, 'Gravewarden spawns explosion VFX');
  assert.equal(wardenResult.hud, 'X-9 GRAVEWARDEN');
  assert.equal(wardenResult.iconWidth, 64, 'Warden HUD icon loads');
  assert.equal(wardenResult.armor, 'quarryWarden');
  assert.equal(wardenResult.maxHp, 125);
  assert.equal(wardenResult.hp, 125);
  assert.equal(wardenResult.damageTaken, 0.85);
  assert.equal(wardenResult.speed, 0.94);
  assert.equal(await snap("(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; g.damagePlayer(20,p.x,p.y,'armory-validation'); return p.hp; })()"), 108, 'Quarry Warden reduces real damagePlayer hit by 15%');

  console.log('ARC LOOM real mouse hold chains lightning across a clustered group; HUD icon loads');
  await play('arcloom', 'vanguard', `(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; for (const [dx,dy] of [[100,0],[150,20],[55,60]]) { const e=g.spawnEnemy('spitter',p.x+dx,p.y+dy,{alerted:false}); e.attackTimer=99; e.wanderPhase=0; } return true; })()`);
  const arcTarget = await snap("(() => { const e=__ORBITAL_PURGE__.state.game.enemies[0], p=__ORBITAL_PURGE__.state.game.player; __ORBITAL_PURGE__.state.game.setAim(e.x,e.y); p.angle=Math.atan2(e.y-p.y,e.x-p.x); return {x:e.x,y:e.y}; })()");
  await fireHold(arcTarget, 120);
  await sleep(80);
  const arcResult = await snap("(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; return {shots:g.stats.shotsFired,ammo:p.ammo,kills:g.stats.kills,damaged:g.enemies.filter(e=>e.maxHp&&e.hp<e.maxHp).length,hud:document.getElementById('weapon-name').textContent,iconWidth:document.getElementById('weapon-icon').naturalWidth,arcs:g.vfx.filter(v=>v.kind==='upgradeSlash').length}; })()");
  console.log('        Arc Loom', JSON.stringify(arcResult));
  assert.ok(arcResult.shots >= 1, 'Arc Loom fires via real mouse hold');
  assert.ok(arcResult.ammo < 20, 'Arc Loom spends ammo');
  assert.ok(arcResult.damaged + arcResult.kills >= 3, 'Arc Loom chains real damage or kills to at least three nearby enemies');
  assert.ok(arcResult.arcs >= 3, 'Arc Loom spawns dedicated arc-slash game-pack VFX');
  assert.equal(arcResult.hud, 'Z-4 ARC LOOM');
  assert.equal(arcResult.iconWidth, 64, 'Arc Loom HUD icon loads from uploaded upgrade assets');

  console.log('RAILSPIKE real click penetrates five lined targets with increased knockback and HUD icon');
  await play('railspike', 'vanguard', `(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; for (const dx of [110,170,230,290,350]) { const e=g.spawnEnemy('skitter',p.x+dx,p.y,{alerted:false}); e.attackTimer=99; } return true; })()`);
  const railTarget = await snap("(() => { const e=__ORBITAL_PURGE__.state.game.enemies[0], p=__ORBITAL_PURGE__.state.game.player; __ORBITAL_PURGE__.state.game.setAim(e.x,e.y); p.angle=Math.atan2(e.y-p.y,e.x-p.x); return {x:e.x,y:e.y}; })()");
  await fireHold(railTarget, 80);
  await sleep(380);
  const railResult = await snap("(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; return {shots:g.stats.shotsFired,ammo:p.ammo,kills:g.stats.kills,hud:document.getElementById('weapon-name').textContent,iconWidth:document.getElementById('weapon-icon').naturalWidth,bigSpark:g.vfx.some(v=>v.kind==='upgradeSpark'&&v.scale===1.5)}; })()");
  console.log('        Railspike', JSON.stringify(railResult));
  assert.equal(railResult.shots, 1, 'semi-auto Railspike fires one round per click');
  assert.equal(railResult.ammo, 4);
  assert.equal(railResult.kills, 5, 'one Railspike slug uses swept collision to pierce all five targets');
  assert.equal(railResult.hud, 'KV-9 RAILSPIKE');
  assert.equal(railResult.iconWidth, 64, 'Railspike HUD icon loads from uploaded upgrade assets');
  assert.ok(railResult.bigSpark, 'Railspike impact uses its enlarged shrapnel-spark signature VFX');

  console.log('RIMECASTER real mouse cryo scatter applies frost slow; HUD icon loads');
  await play('rimecaster', 'vanguard', `(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; const e=g.spawnEnemy('brute',p.x+100,p.y,{alerted:false}); e.attackTimer=99; e.chargeCooldown=99; return true; })()`);
  const rimeTarget = await snap("(() => { const e=__ORBITAL_PURGE__.state.game.enemies[0], p=__ORBITAL_PURGE__.state.game.player; __ORBITAL_PURGE__.state.game.setAim(e.x,e.y); p.angle=Math.atan2(e.y-p.y,e.x-p.x); return {x:e.x,y:e.y}; })()");
  await fireHold(rimeTarget, 150);
  await sleep(240);
  const rimeResult = await snap("(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player, e=g.enemies[0]; return {shots:g.stats.shotsFired,ammo:p.ammo,frostTimer:e?.frostTimer||0,frostFactor:e?.frostFactor||1,hud:document.getElementById('weapon-name').textContent,iconWidth:document.getElementById('weapon-icon').naturalWidth,smoke:g.vfx.some(v=>v.kind==='upgradeSmoke')}; })()");
  console.log('        Rimecaster', JSON.stringify(rimeResult));
  assert.ok(rimeResult.shots >= 1); assert.ok(rimeResult.ammo < 24);
  assert.ok(rimeResult.frostTimer > 0, 'Rimecaster real projectile applies frost status'); assert.equal(rimeResult.frostFactor, 0.52);
  assert.equal(rimeResult.hud, 'C-6 RIMECASTER'); assert.equal(rimeResult.iconWidth, 64, 'Rimecaster HUD icon loads');
  assert.ok(rimeResult.smoke, 'Rimecaster frost vapor uses upgrade smoke pack');

  console.log('ANCHOR real click launches slow gravity orb and implodes; HUD icon loads');
  await play('anchor', 'vanguard', `(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player; const e=g.spawnEnemy('brute',p.x+260,p.y,{alerted:false}); e.attackTimer=99; e.chargeCooldown=99; return true; })()`);
  const anchorTarget = await snap("(() => { const e=__ORBITAL_PURGE__.state.game.enemies[0], p=__ORBITAL_PURGE__.state.game.player; __ORBITAL_PURGE__.state.game.setAim(e.x,e.y); p.angle=Math.atan2(e.y-p.y,e.x-p.x); return {x:e.x,y:e.y}; })()");
  await fireHold(anchorTarget, 80);
  await sleep(520);
  const anchorResult = await snap("(() => { const g=__ORBITAL_PURGE__.state.game, p=g.player, e=g.enemies[0]; return {shots:g.stats.shotsFired,ammo:p.ammo,hp:e?.hp??0,maxHp:e?.maxHp??0,hud:document.getElementById('weapon-name').textContent,iconWidth:document.getElementById('weapon-icon').naturalWidth}; })()");
  console.log('        Anchor', JSON.stringify(anchorResult));
  assert.equal(anchorResult.shots, 1); assert.equal(anchorResult.ammo, 2);
  assert.ok(anchorResult.hp < anchorResult.maxHp, 'Anchor gravity implosion damages Brute');
  assert.equal(anchorResult.hud, 'M-0 ANCHOR'); assert.equal(anchorResult.iconWidth, 64, 'Anchor HUD icon loads');

  assert.deepEqual(await snap("__ORBITAL_PURGE__.state.game.weaponOrder"), WEAPONS, 'all twelve owned weapons are in canonical slot order');
  assert.deepEqual(errors, [], 'browser log should be clean');
  console.log('PASS    All eight expansion/new weapons (including Arc Loom, Railspike, Rimecaster and Anchor) and both new armors are playable with real mouse input');
}

main().catch((error) => { failed = true; console.error(error?.stack || error); }).finally(async () => {
  try { client?.close(); } catch {}
  if (chrome?.pid) spawnSync('taskkill', ['/pid', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
  try { server?.kill(); } catch {}
  await sleep(200);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  process.exitCode = failed ? 1 : 0;
});
