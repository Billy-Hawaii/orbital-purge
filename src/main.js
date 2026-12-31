// ORBITAL PURGE — browser controller, input, HUD and game flow.

import { Game } from './sim.js';
import { Renderer } from './renderer.js';
import { AudioEngine } from './audio.js';
import { DIRECTIONAL_ASSETS } from './directional-assets.js';
import { CARNAGE_VFX, CARNAGE_ART } from './carnage-assets.js';
import {
  PLAYER_DEF, STRATAGEMS, ARROW_GLYPH, ENEMY_DEFS, EXTRACTION_TIME, ORBITAL_DELAY, LZ,
  WEAPON_DEFS, WEAPON_ORDER,
} from './config.js';

const $ = (sel, root = document) => root.querySelector(sel);
const refs = {
  app: $('#app'), canvas: $('#game-canvas'), minimap: $('#minimap'),
  title: $('#title-screen'), manual: $('#manual-screen'), pause: $('#pause-screen'), end: $('#end-screen'),
  hudSamples: $('#hud-samples'), hudTime: $('#hud-time'), pips: [...document.querySelectorAll('#spire-pips i')], objectiveText: $('#objective-text'),
  hpText: $('#hp-text'), hpFill: $('#hp-fill'), hpBar: $('.hp-bar'), stimCount: $('#stim-count'), grenadeCount: $('#grenade-count'), dashState: $('#dash-state'),
  ammoText: $('#ammo-text'), reloadFill: $('#reload-fill'), weaponState: $('#weapon-state'),
  weaponName: $('#weapon-name'), weaponIcon: $('#weapon-icon'),
  stratList: $('#stratagem-list'), inputSlots: $('#input-slots'), extractBanner: $('#extract-banner'),
  alerts: $('#alerts'), announcement: $('#announcement'), announceKicker: $('#announcement .announce-kicker'), announceTitle: $('#announcement .announce-title'), announceBody: $('#announcement .announce-body'), toast: $('#hud-toast'),
  btnSound: $('#btn-sound'), endTitle: $('#end-title'), endEyebrow: $('#end-eyebrow'), endSubtitle: $('#end-subtitle'),
  statTime: $('#stat-time'), statSpires: $('#stat-spires'), statKills: $('#stat-kills'), statAccuracy: $('#stat-accuracy'), statSamples: $('#stat-samples'), statDamage: $('#stat-damage'),
};

const assetOverride = window.__ORBITAL_PURGE_ASSETS__ || null;
function assetUrl(relative) {
  if (assetOverride && assetOverride[relative]) return assetOverride[relative];
  return new URL('assets/pixellab/' + relative, document.baseURI).href;
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const ART = {
  player: 'art/player.png', skitter: 'art/skitter.png', spitter: 'art/spitter.png', brute: 'art/brute.png',
  spire: 'art/hive-spire.png', dropPod: 'art/drop-pod.png', dropship: 'art/dropship.png',
  supplyPod: 'art/supply-pod.png', sample: 'art/sample.png', boulder: 'art/boulder.png', sporePod: 'art/spore-pod.png',
  bloodPool: CARNAGE_ART.bloodPool,
};

const audio = new AudioEngine();
const params = new URLSearchParams(window.location.search);
const state = {
  game: null, renderer: null, started: false, paused: false, modal: null, manualReturn: 'title',
  keys: new Set(), firingHeld: false, mouse: { sx: 0, sy: 0, inside: false },
  endTimer: null, endShown: false, announcementTimer: null, toastTimer: null, hudClock: 0,
};

function isActive() {
  return Boolean(state.started && !state.paused && state.modal !== 'manual' && state.game?.status === 'playing');
}
function formatTime(sec) {
  const n = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

function loadImage(relative) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => { console.warn('[ORBITAL PURGE] Missing art:', relative); resolve(null); };
    img.src = assetUrl(relative);
  });
}
async function loadVfx(id) {
  try {
    const base = `vfx/${id}/${id}`;
    let json = window.__ORBITAL_PURGE_VFX_META__?.[id] || null;
    if (!json) {
      const res = await fetch(assetUrl(base + '.json'));
      if (!res.ok) throw new Error(String(res.status));
      json = await res.json();
    }
    const image = await loadImage(base + '.png');
    if (!image || !Array.isArray(json.frames)) return null;
    return { image, frames: json.frames, meta: json.meta || {} };
  } catch (error) {
    console.warn('[ORBITAL PURGE] VFX metadata missing:', id, error.message);
    return null;
  }
}
async function loadDirectional() {
  const packs = {};
  for (const [id, meta] of Object.entries(DIRECTIONAL_ASSETS)) {
    const atlas = await loadImage(meta.atlas);
    packs[id] = {
      cell: meta.cell, columns: meta.columns, rows: meta.rows, dirs: [...meta.dirs],
      states: structuredClone(meta.states), atlas,
    };
  }
  return packs;
}
async function loadCarnageVfx(def) {
  if (!def?.meta) return null;
  const image = await loadImage(def.image);
  if (!image) return null;
  return { image, frames: def.meta.frames, meta: def.meta.meta || {} };
}
async function loadArt() {
  const sprites = {};
  const entries = Object.entries(ART);
  await Promise.all(entries.map(async ([key, file]) => { sprites[key] = await loadImage(file); }));
  const [orbital, ichor, gore, blood, directional] = await Promise.all([
    loadVfx('orbital-impact'), loadVfx('ichor-burst'),
    loadCarnageVfx(CARNAGE_VFX.gore), loadCarnageVfx(CARNAGE_VFX.blood), loadDirectional(),
  ]);
  return { sprites, vfx: { orbital, ichor, gore, blood }, directional };
}
function hydrateAssetImages() {
  document.querySelectorAll('[data-asset]').forEach((img) => {
    if (!img.getAttribute('src')) img.src = assetUrl(img.dataset.asset);
  });
}

// ── Alerts and announcements ────────────────────────────────────────────────
function pushAlert(text, tone = 'info') {
  const el = document.createElement('div');
  el.className = `alert alert-${tone}`;
  const mark = document.createElement('span'); mark.className = 'alert-mark';
  const copy = document.createElement('span'); copy.textContent = text;
  el.append(mark, copy);
  refs.alerts.append(el);
  while (refs.alerts.children.length > 3) refs.alerts.firstElementChild.remove();
  setTimeout(() => { el.classList.add('is-out'); setTimeout(() => el.remove(), 300); }, 4300);
}
function announce(kicker, title, body, tone = 'info', duration = 2800) {
  refs.announcement.dataset.tone = tone;
  refs.announceKicker.textContent = kicker;
  refs.announceTitle.textContent = title;
  refs.announceBody.textContent = body;
  refs.announcement.classList.remove('show');
  void refs.announcement.offsetWidth;
  refs.announcement.classList.add('show');
  clearTimeout(state.announcementTimer);
  state.announcementTimer = setTimeout(() => refs.announcement.classList.remove('show'), duration);
}
function toast(text, tone = 'info') {
  refs.toast.textContent = text;
  refs.toast.dataset.tone = tone;
  refs.toast.classList.add('on');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => refs.toast.classList.remove('on'), 1900);
}
function refuse(text) { audio.error(); toast(text, 'error'); }

function stratName(id) { return STRATAGEMS.find((s) => s.id === id)?.name ?? id; }

function handleEvents(events) {
  for (const event of events) {
    audio.handle(event);
    switch (event.type) {
      case 'orbitalArmed':
        state.firingHeld = false;
        state.game.setFiring(false);
        toast('ORBITAL LANCE armed — click a target. Right-click / Esc cancels.');
        break;
      case 'targetingCancelled':
        toast('Targeting cancelled.');
        break;
      case 'stratagemDenied':
        if (event.id === 'extraction' && event.reason === 'objectives') refuse('EXTRACTION LOCKED — destroy all 3 Brood Spires.');
        else if (event.id === 'extraction' && event.reason === 'already-called') refuse('Dropship already inbound.');
        else if (event.reason === 'cooldown') refuse(`${stratName(event.id)} offline — ${Math.ceil(event.remaining)}s remaining.`);
        else refuse('Stratagem unavailable.');
        break;
      case 'orbitalCalled':
        clearTimeout(state.toastTimer);
        refs.toast.classList.remove('on');
        pushAlert('Orbital Lance target marked. Impact in 1.0s — clear the circle!', 'warn');
        break;
      case 'orbitalImpact':
        pushAlert(event.kills > 0 ? `Orbital Lance: ${event.kills} hostile${event.kills === 1 ? '' : 's'} purged.` : 'Orbital Lance impacted empty ground.', event.kills > 0 ? 'good' : 'info');
        break;
      case 'resupplyCalled':
        pushAlert('Resupply canister inbound on your position.', 'info');
        break;
      case 'resupplyLanded':
        pushAlert('Resupply landed: all three weapons restocked, +1 stim and +1 frag.', 'good');
        break;
      case 'weaponSwitched': {
        const def = WEAPON_DEFS[event.weapon];
        const line = event.weapon === 'ripper'
          ? 'MK-2 RIPPER — seven-pellet close-range shredder. Expect gore.'
          : event.weapon === 'grinder'
            ? 'M-90 GRINDER — heavy rotary cannon. Hold the trigger.'
            : 'VK-7 PULSE RIFLE — balanced automatic.';
        toast(line);
        break;
      }
      case 'reloadStarted':
        break;
      case 'dryFire':
        if (!state._dryWarn || performance.now() - state._dryWarn > 1500) { state._dryWarn = performance.now(); toast('MAGAZINE EMPTY — press R or call Resupply.', 'error'); }
        break;
      case 'enemyKilled':
        if (event.enemyType === 'brute') pushAlert('Brute neutralized.', 'good');
        break;
      case 'sampleCollected':
        pushAlert(`Rare sample recovered — ${event.count} total.`, 'good');
        break;
      case 'spireDestroyed':
        pushAlert(`${event.name} destroyed — ${event.remaining} to go.`, 'good');
        announce('BROOD STRUCTURE DOWN', `${event.name.toUpperCase()} DESTROYED`, event.remaining > 0 ? `${event.remaining} spire${event.remaining === 1 ? '' : 's'} left. The swarm is agitated.` : 'All Brood Spires purged. Extraction protocol is now available.', 'lime', 3300);
        break;
      case 'extractionAvailable':
        announce('EXTRACTION PROTOCOL', 'DROPSHIP READY', 'Enter ↑ ↑ ↓ ↓ to call extraction. Return to the original landing ring.', 'lime', 5200);
        pushAlert('Extraction code unlocked: ↑ ↑ ↓ ↓', 'good');
        break;
      case 'extractionCalled':
        announce('VANGUARD OPS', 'DROPSHIP INBOUND', `${EXTRACTION_TIME}s until arrival. Return to the landing ring in Sector 7G.`, 'warn', 3800);
        pushAlert(`Dropship inbound — ${EXTRACTION_TIME}s. Get to the landing ring!`, 'warn');
        break;
      case 'dropshipArrived':
        announce('VANGUARD OPS', 'DROPSHIP ON STATION', 'Board now — stand inside the green landing ring.', 'lime', 5200);
        pushAlert('Dropship on station. BOARD NOW.', 'good');
        break;
      case 'gameOver':
        handleGameOver(event.result, event.reason);
        break;
      default:
        break;
    }
  }
}

function handleGameOver(result, reason) {
  if (state.endShown) return;
  state.endShown = true;
  const g = state.game;
  g.shake = 0;
  state.keys.clear();
  state.firingHeld = false;
  audio.stinger(result);
  if (result === 'victory') {
    refs.end.dataset.result = 'victory';
    refs.endEyebrow.textContent = 'AFTER-ACTION REPORT // HIVE PROTOCOL';
    refs.endTitle.textContent = 'EXTRACTION COMPLETE';
    refs.endSubtitle.textContent = 'The dropship has you. Sector 7G is quiet — for now.';
  } else {
    refs.end.dataset.result = 'defeat';
    refs.endEyebrow.textContent = 'AFTER-ACTION REPORT // VANGUARD-01 LOST';
    refs.endTitle.textContent = 'SIGNAL LOST';
    refs.endSubtitle.textContent = 'Vanguard-01 fell before the dropship could reach Sector 7G. The Brood remains.';
  }
  const s = g.stats;
  refs.statTime.textContent = formatTime(g.time);
  refs.statSpires.textContent = `${s.spiresDestroyed} / 3`;
  refs.statKills.textContent = String(s.kills);
  refs.statAccuracy.textContent = s.shotsFired ? `${Math.round((s.shotsHit / s.shotsFired) * 100)}%` : '0%';
  refs.statSamples.textContent = String(s.samples);
  refs.statDamage.textContent = String(Math.round(s.damageTaken));
  clearTimeout(state.endTimer);
  state.endTimer = setTimeout(() => {
    if (state.started && state.game?.status === 'ended') refs.end.classList.remove('hidden');
  }, 650);
}

// ── HUD ─────────────────────────────────────────────────────────────────────
function codeGlyphs(code) { return code.map((d) => ARROW_GLYPH[d]).join(' '); }
function updateHud() {
  const g = state.game;
  if (!g) return;
  const p = g.player, s = g.stats, ex = g.extraction;
  refs.hudSamples.textContent = String(s.samples);
  refs.hudTime.textContent = formatTime(g.time);
  for (let i = 0; i < refs.pips.length; i++) refs.pips[i].classList.toggle('dead', !g.spires[i].alive);
  const left = g.getRemainingSpires().length;
  refs.objectiveText.textContent = left > 0 ? `${left} SPIRE${left === 1 ? '' : 'S'} REMAIN` : !ex.called ? 'EXTRACTION READY — CALL IT' : !ex.dropshipArrived ? `DROPSHIP IN ${Math.ceil(ex.timer)}s` : 'BOARD DROPSHIP';
  refs.hpText.textContent = String(Math.ceil(p.hp));
  refs.hpFill.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
  refs.hpBar.classList.toggle('low', p.hp <= 30);
  refs.stimCount.textContent = String(p.stims);
  refs.grenadeCount.textContent = String(p.grenades);
  refs.dashState.textContent = p.dashCooldown > 0 ? `${p.dashCooldown.toFixed(1)}s` : 'READY';
  refs.dashState.classList.toggle('is-cooling', p.dashCooldown > 0);
  const def = WEAPON_DEFS[p.weapon];
  if (state._weaponShown !== p.weapon) {
    state._weaponShown = p.weapon;
    refs.weaponName.textContent = def.name;
    refs.weaponIcon.src = assetUrl(def.icon);
    refs.weaponIcon.alt = def.name;
  }
  const ammoKey = `${p.weapon}:${p.ammo}/${p.reserve}`;
  if (state._ammoKey !== ammoKey) {
    state._ammoKey = ammoKey;
    refs.ammoText.innerHTML = `${p.ammo} <small>/ ${p.reserve}</small>`;
    refs.ammoText.classList.toggle('is-low', p.ammo <= Math.max(3, Math.floor(def.magSize * 0.2)));
  }
  const reload = p.reloadTimer > 0 ? 1 - p.reloadTimer / def.reloadTime : 0;
  refs.reloadFill.style.width = `${Math.max(0, Math.min(1, reload)) * 100}%`;
  refs.weaponState.textContent = p.reloadTimer > 0 ? 'RELOADING' : p.ammo === 0 ? 'EMPTY' : def.hudState;

  // Stratagem cards. Rebuild only when the visible status string changes.
  const cards = STRATAGEMS.map((strat) => {
    const cd = g.stratagemCd[strat.id] ?? 0;
    const locked = strat.id === 'extraction' && !ex.available;
    const cooling = cd > 0 || (strat.id === 'extraction' && ex.called && !ex.dropshipArrived);
    const target = strat.id === 'orbital' && g.targeting?.type === 'orbital';
    let badge = 'READY';
    if (target) badge = 'TARGETING';
    else if (locked) badge = 'LOCKED';
    else if (cd > 0) badge = `${Math.ceil(cd)}s`;
    else if (strat.id === 'extraction' && ex.called) badge = ex.dropshipArrived ? 'ON STATION' : `IN ${Math.ceil(ex.timer)}s`;
    else if (strat.id === 'resupply' && g.pendingResupply) badge = 'INBOUND';
    const cls = target ? 'is-ready' : cooling ? 'is-cooling' : locked ? 'is-locked' : 'is-ready';
    return { html: `<div class="strat-card ${cls}" data-strat="${strat.id}"><img src="${esc(assetUrl(strat.icon))}" alt=""><div class="strat-copy"><div class="strat-name">${strat.name}<small>${strat.id === 'extraction' ? 'MISSION' : strat.id === 'orbital' ? 'OFFENSIVE' : 'SUPPORT'}</small></div><div class="strat-code">${codeGlyphs(strat.code)}</div></div><span class="strat-badge">${badge}</span></div>` };
  });
  const key = cards.map((c) => c.html).join('') + '|' + g.inputBuffer.join(',') + '|' + (g.targeting?.type ?? '') + '|' + (ex.called ? ex.dropshipArrived : '') + '|' + ex.available + '|' + g.pendingResupply;
  if (state._stratKey !== key) {
    state._stratKey = key;
    refs.stratList.innerHTML = cards.map((c) => c.html).join('');
    const maxSlots = 4;
    refs.inputSlots.innerHTML = Array.from({ length: maxSlots }, (_, i) => `<span class="input-slot ${g.inputBuffer[i] ? '' : 'empty'}">${g.inputBuffer[i] ? ARROW_GLYPH[g.inputBuffer[i]] : '·'}</span>`).join('');
  }
  if (ex.available && !ex.called) {
    refs.extractBanner.className = '';
    refs.extractBanner.innerHTML = `EXTRACTION READY <small>ENTER ↑ ↑ ↓ ↓ · RETURN TO THE LANDING RING</small>`;
  } else if (ex.called && !ex.dropshipArrived) {
    refs.extractBanner.className = '';
    refs.extractBanner.innerHTML = `DROPSHIP INBOUND // ${Math.ceil(ex.timer)}s <small>HOLD OUT · RETURN TO THE LANDING RING</small>`;
  } else if (ex.dropshipArrived) {
    refs.extractBanner.className = 'is-arrived';
    refs.extractBanner.innerHTML = `DROPSHIP ON STATION <small>BOARD NOW — ENTER THE LANDING RING</small>`;
  } else refs.extractBanner.className = 'hidden';
}

// ── Lifecycle ───────────────────────────────────────────────────────────────
function startMatch({ silent = false } = {}) {
  if (!silent) { audio.init(); audio.click(); }
  let seed = Date.now() & 0x7fffffff;
  if (params.has('seed')) seed = Number(params.get('seed')) || seed;
  const game = new Game({ seed });
  state.game = game;
  state.started = true; state.paused = false; state.modal = null; state.endShown = false;
  state.keys.clear(); state.firingHeld = false;
  state._ammoKey = null; state._stratKey = null; state._dryWarn = 0;
  state._weaponShown = null;
  clearTimeout(state.endTimer);
  state.renderer.setGame(game);
  state.renderer.setMouse(state.mouse.sx, state.mouse.sy, false);
  state.mouse.inside = false;
  refs.title.classList.add('hidden');
  refs.manual.classList.add('hidden');
  refs.pause.classList.add('hidden');
  refs.end.classList.add('hidden');
  refs.alerts.innerHTML = '';
  refs.announcement.classList.remove('show');
  refs.extractBanner.className = 'hidden';
  refs.app.dataset.mode = 'playing';
  state.hudClock = 0;
  updateHud();
  announce('VANGUARD OPS', 'DROP COMPLETE', 'Purge three Brood Spires, then call Extraction. Watch the arrow codes.', 'info', 4200);
  pushAlert('Vanguard-01 deployed. Weapons free.', 'info');
  if (!silent) refs.canvas.focus({ preventScroll: true });
}

function returnToTitle() {
  state.started = false; state.paused = false; state.modal = null; state.endShown = false;
  state.keys.clear(); state.firingHeld = false;
  clearTimeout(state.endTimer);
  refs.alerts.innerHTML = '';
  refs.announcement.classList.remove('show');
  refs.extractBanner.className = 'hidden';
  refs.pause.classList.add('hidden'); refs.manual.classList.add('hidden'); refs.end.classList.add('hidden');
  refs.title.classList.remove('hidden');
  refs.app.dataset.mode = 'title';
  if (state.game) state.game.setFiring(false);
}

function setPaused(paused) {
  if (!state.started || state.game.status !== 'playing') return;
  state.paused = paused;
  state.keys.clear(); state.firingHeld = false;
  state.game.setFiring(false);
  refs.pause.classList.toggle('hidden', !paused);
  refs.manual.classList.add('hidden');
}

function openManual(returnTo) {
  audio.click();
  state.manualReturn = returnTo;
  state.modal = 'manual';
  refs.manual.classList.remove('hidden');
  if (returnTo === 'pause') refs.pause.classList.add('hidden');
  else refs.title.classList.add('hidden');
}
function closeManual() {
  state.modal = null;
  refs.manual.classList.add('hidden');
  if (state.manualReturn === 'pause' && state.paused) refs.pause.classList.remove('hidden');
  else refs.title.classList.remove('hidden');
}
function toggleSound() {
  audio.init();
  audio.toggleMuted();
  refs.btnSound.textContent = audio.muted ? '×' : '♫';
  refs.btnSound.title = audio.muted ? 'Unmute audio [M]' : 'Mute audio [M]';
}

// ── Input ───────────────────────────────────────────────────────────────────
function eventCoords(e) {
  const r = refs.canvas.getBoundingClientRect();
  const sx = e.clientX - r.left, sy = e.clientY - r.top;
  return { sx, sy, inside: sx >= 0 && sy >= 0 && sx <= r.width && sy <= r.height };
}
function updateMouse(e) {
  const p = eventCoords(e);
  state.mouse.sx = p.sx; state.mouse.sy = p.sy; state.mouse.inside = p.inside;
  if (state.renderer) {
    state.renderer.setMouse(p.sx, p.sy, p.inside && isActive());
    if (isActive()) {
      const world = state.renderer.screenToWorld(p.sx, p.sy);
      state.game.setAim(world.x, world.y);
    }
  }
}
function handleKeyDown(e) {
  if (state.modal === 'manual') {
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); closeManual(); }
    return;
  }
  if (e.code === 'Escape') {
    e.preventDefault(); e.stopPropagation();
    if (state.game?.targeting) { state.game.cancelTargeting(); state.firingHeld = false; }
    else if (state.started && state.game.status === 'playing') setPaused(!state.paused);
    return;
  }
  if (!state.started) {
    if (e.code === 'Enter' && !refs.title.classList.contains('hidden')) { e.preventDefault(); startMatch(); }
    return;
  }
  if (e.code === 'KeyP' && !e.repeat) {
    e.preventDefault(); e.stopPropagation();
    if (state.game.status === 'playing') setPaused(!state.paused);
    return;
  }
  if (state.paused) return;
  if (state.game.status !== 'playing') return;
  if (e.code === 'KeyM' && !e.repeat) { toggleSound(); e.preventDefault(); return; }
  const weaponKeys = { Digit1: 'rifle', Digit2: 'ripper', Digit3: 'grinder' };
  if (weaponKeys[e.code] && !e.repeat) {
    e.preventDefault(); e.stopPropagation();
    state.game.switchWeapon(weaponKeys[e.code]);
    return;
  }
  if (e.code === 'KeyQ' && !e.repeat) {
    e.preventDefault(); e.stopPropagation();
    state.game.cycleWeapon(e.shiftKey ? -1 : 1);
    return;
  }
  const arrowMap = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' };
  if (arrowMap[e.code]) {
    e.preventDefault(); e.stopPropagation();
    if (e.repeat) return;
    const result = state.game.inputArrow(arrowMap[e.code]);
    if (result.pending) audio.click();
    state._stratKey = null;
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault(); e.stopPropagation();
    if (e.repeat) return;
    let ix = 0, iy = 0;
    if (state.keys.has('KeyA')) ix -= 1; if (state.keys.has('KeyD')) ix += 1;
    if (state.keys.has('KeyW')) iy -= 1; if (state.keys.has('KeyS')) iy += 1;
    state.game.dash(ix, iy);
    return;
  }
  if (e.code === 'KeyR') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) state.game.startReload(); return; }
  if (e.code === 'KeyG') {
    e.preventDefault(); e.stopPropagation();
    if (e.repeat) return;
    if (!state.game.throwGrenade(state.game.aim.x, state.game.aim.y)) refuse('NO FRAGS LEFT.');
    return;
  }
  if (e.code === 'KeyH') {
    e.preventDefault(); e.stopPropagation();
    if (e.repeat) return;
    if (!state.game.useStim()) refuse(state.game.player.stims <= 0 ? 'NO STIMS LEFT.' : 'VITALS ALREADY FULL.');
    return;
  }
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
    state.keys.add(e.code);
    e.preventDefault(); e.stopPropagation();
  }
}
function handleKeyUp(e) {
  state.keys.delete(e.code);
}
function wireInput() {
  window.addEventListener('keydown', handleKeyDown, true);
  window.addEventListener('keyup', handleKeyUp, true);
  window.addEventListener('blur', () => { state.keys.clear(); state.firingHeld = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && isActive()) setPaused(true); });
  refs.canvas.addEventListener('pointermove', updateMouse);
  refs.canvas.addEventListener('pointerenter', updateMouse);
  refs.canvas.addEventListener('pointerleave', () => {
    state.mouse.inside = false;
    state.renderer?.setMouse(state.mouse.sx, state.mouse.sy, false);
  });
  refs.canvas.addEventListener('pointerdown', (e) => {
    if (!isActive()) return;
    updateMouse(e);
    if (e.button === 0) {
      e.preventDefault();
      if (state.game.targeting?.type === 'orbital') {
        if (state.game.callOrbital(state.game.aim.x, state.game.aim.y)) {
          state.firingHeld = false;
          state._stratKey = null;
        }
        return;
      }
      state.firingHeld = true;
      state.game.setFiring(true);
    } else if (e.button === 2) {
      e.preventDefault();
      if (state.game.targeting) { state.game.cancelTargeting(); state.firingHeld = false; }
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) {
      state.firingHeld = false;
      state.game?.setFiring(false);
    }
  });
  refs.canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (!isActive()) return;
    if (state.game.targeting) { state.game.cancelTargeting(); state.firingHeld = false; }
  });
  window.addEventListener('wheel', (e) => {
    if (!isActive()) return;
    if (state.game.cycleWeapon(e.deltaY > 0 ? 1 : -1)) e.preventDefault();
  }, { passive: false });
  window.addEventListener('resize', () => state.renderer?.resize());
  if (window.ResizeObserver) new ResizeObserver(() => state.renderer?.resize()).observe(refs.canvas);
}

function onWindowPointerMove(e) {
  // Continue tracking aim while a held shot drags outside the canvas.
  updateMouse(e);
  if (state.mouse.inside && isActive() && state.firingHeld) state.game.setFiring(true);
}

function wireUi() {
  $('#btn-start').addEventListener('click', () => startMatch());
  $('#btn-manual-title').addEventListener('click', () => openManual('title'));
  $('#btn-manual').addEventListener('click', () => { if (state.paused) openManual('pause'); else { setPaused(true); openManual('pause'); } });
  $('#btn-manual-pause').addEventListener('click', () => openManual('pause'));
  $('#btn-close-manual').addEventListener('click', closeManual);
  $('#btn-resume').addEventListener('click', () => { audio.click(); setPaused(false); });
  $('#btn-pause').addEventListener('click', () => setPaused(true));
  $('#btn-restart-pause').addEventListener('click', () => startMatch());
  $('#btn-title-pause').addEventListener('click', returnToTitle);
  $('#btn-again').addEventListener('click', () => startMatch());
  $('#btn-title-end').addEventListener('click', returnToTitle);
  refs.btnSound.addEventListener('click', toggleSound);
  document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) b.blur(); });
}

let lastFrame = performance.now(), accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastFrame) / 1000; lastFrame = now;
  if (!Number.isFinite(dt)) dt = 0;
  dt = Math.min(dt, 0.1);
  const g = state.game;
  if (!g) return;
  if (isActive()) {
    let ix = 0, iy = 0;
    if (state.keys.has('KeyA')) ix -= 1; if (state.keys.has('KeyD')) ix += 1;
    if (state.keys.has('KeyW')) iy -= 1; if (state.keys.has('KeyS')) iy += 1;
    g.setMove(ix, iy);
    const mouse = state.renderer.screenToWorld(state.mouse.sx, state.mouse.sy);
    g.setAim(mouse.x, mouse.y);
    g.setFiring(state.firingHeld && !g.targeting);
    accumulator += dt;
    const fixed = 1 / 60; let steps = 0;
    while (accumulator >= fixed && steps < 6 && g.status === 'playing') {
      g.step(fixed); accumulator -= fixed; steps++;
    }
    if (steps >= 6) accumulator = 0;
    const events = g.drainEvents();
    if (events.length) handleEvents(events);
  }
  state.renderer.render(dt);
  if (state.started) {
    state.hudClock += dt;
    if (state.hudClock > 0.05) { state.hudClock = 0; updateHud(); }
  }
}

function advanceSimulation(seconds) {
  const g = state.game;
  if (!g || g.status !== 'playing') return;
  const dt = 1 / 30; let remaining = seconds;
  while (remaining > 0 && g.status === 'playing') {
    const d = Math.min(dt, remaining);
    g.step(d); remaining -= dt;
    const events = g.drainEvents();
    if (events.length) handleEvents(events);
  }
  state.hudClock = 100;
}

async function boot() {
  hydrateAssetImages();
  wireUi(); wireInput();
  const assets = await loadArt();
  const seed = params.has('seed') ? Number(params.get('seed')) || 1 : 1;
  const initialGame = new Game({ seed });
  state.game = initialGame;
  state.renderer = new Renderer(refs.canvas, refs.minimap, initialGame, assets);
  state.renderer.setMouse(0, 0, false);
  window.addEventListener('pointermove', onWindowPointerMove);
  updateHud();
  window.__ORBITAL_PURGE__ = { state, assets, audio, startMatch, advanceSimulation };
  // Ember's player assigns a generic browser title after scripts mount.
  for (const delay of [0, 220, 850]) setTimeout(() => { document.title = 'ORBITAL PURGE — Hive Protocol'; }, delay);
  requestAnimationFrame(frame);
  if (params.has('autostart')) startMatch({ silent: true });
}

boot().catch((error) => {
  console.error('[ORBITAL PURGE] failed to boot', error);
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;inset:20px;z-index:9999;padding:20px;background:#210d0d;color:#ffdddd;white-space:pre-wrap;overflow:auto';
  box.textContent = 'ORBITAL PURGE failed to boot.\n\n' + (error?.stack || String(error));
  document.body.append(box);
});
