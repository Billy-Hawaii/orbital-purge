// ORBITAL PURGE — browser controller, input, HUD and game flow.

import { Game } from './sim.js';
import './content-hot-reload.js';
import { LEVEL_DRAFTS } from './levels.generated.js';
import { Renderer } from './renderer.js';
import { AudioEngine } from './audio.js';
import { DIRECTIONAL_ASSETS } from './directional-assets.js';
import { CARNAGE_VFX, CARNAGE_ART } from './carnage-assets.js';
import { SUPPORT_ART } from './support-assets.js';
import { ENEMY_ART } from './enemy-assets.js';
import { EXPANSION_ART } from './expansion-assets.js';
import { CAMPAIGN_ART } from './campaign-assets.js';
import { MAP_ART } from './map-assets.js';
import { MAP_DETAIL_ART } from './map-detail-assets.js';
import { OBJECT_ANIMATION_ART } from './object-animation-assets.js';
import { ISO_FLOOR_ART } from './iso-floor-assets.js';
import { ISO_ACTORS, ISO_ACTOR_ART } from './iso-actor-assets.js';
import { ISO_OBJECT_ANIMATION_ART } from './iso-object-animation-assets.js';
import { ISO_VFX } from './iso-vfx-assets.js';
import { UPGRADE_VFX } from './upgrade-vfx-assets.js';
import { UPGRADE_NORMALS } from './upgrade-normal-assets.js';
import { initI18n, setLanguage, getLanguage, t, LANGUAGES } from './i18n.js';
import {
  CAMPAIGN, CAMPAIGN_ENDING, LORE_ENTRIES, getCampaignMission,
  isCampaignMissionUnlocked, isCampaignComplete, nextCampaignMission,
} from './story.js';
import {
  PLAYER_DEF, STRATAGEMS, ARROW_GLYPH, ENEMY_DEFS, EXTRACTION_TIME, ORBITAL_DELAY, LZ,
  WEAPON_DEFS, WEAPON_ORDER, WEAPON_ACQUISITION,
  MISSIONS, DIFFICULTIES, MODIFIERS, PERKS, PERK_ORDER, RANKS, ARMORS, ARMOR_ORDER, WORLDS, WORLD_ORDER, BIOMES, DIRECTIVES, rankForXp,
  LOADOUT_STRATAGEMS, STRATAGEM_SLOT_LIMIT,
  ATTACHMENTS, ATTACHMENT_ORDER, MODULES, MODULE_ORDER,
  SERVICE_TRACK, EXCHANGE_OFFERS,
} from './config.js';

const $ = (sel, root = document) => root.querySelector(sel);
const refs = {
  app: $('#app'), canvas: $('#game-canvas'), minimap: $('#minimap'),
  title: $('#title-screen'), manual: $('#manual-screen'), pause: $('#pause-screen'), end: $('#end-screen'),
  deployment: $('#deployment-screen'), armory: $('#armory-screen'), ledger: $('#ledger-screen'), testerScreen: $('#tester-screen'), testerOptions: $('#tester-options'),
  campaign: $('#campaign-screen'), campaignStrip: $('#campaign-strip'),
  campaignFiled: $('#campaign-filed'), campaignOverview: $('#campaign-overview'), campaignMissionList: $('#campaign-mission-list'),
  campaignMissionDetail: $('#campaign-mission-detail'), campaignArchive: $('#campaign-archive'),
  campaignEnding: $('#campaign-ending'), endingEyebrow: $('#ending-eyebrow'), endingTitle: $('#ending-title'), endingCopy: $('#ending-copy'), endingArt: $('#ending-art'),
  credits: $('#credits-screen'),
  hudSamples: $('#hud-samples'), hudTime: $('#hud-time'), pips: [], objectiveText: $('#objective-text'), objectiveKicker: $('#objective-kicker'),
  hpText: $('#hp-text'), hpFill: $('#hp-fill'), hpBar: $('.hp-bar'), stimCount: $('#stim-count'), grenadeCount: $('#grenade-count'), dashState: $('#dash-state'),
  ammoText: $('#ammo-text'), reloadFill: $('#reload-fill'), weaponState: $('#weapon-state'),
  weaponName: $('#weapon-name'), weaponIcon: $('#weapon-icon'),
  stratList: $('#stratagem-list'), inputSlots: $('#input-slots'), extractBanner: $('#extract-banner'),
  alerts: $('#alerts'), announcement: $('#announcement'), announceKicker: $('#announcement .announce-kicker'), announceTitle: $('#announcement .announce-title'), announceBody: $('#announcement .announce-body'), toast: $('#hud-toast'),
  btnSound: $('#btn-sound'), endTitle: $('#end-title'), endEyebrow: $('#end-eyebrow'), endSubtitle: $('#end-subtitle'), endMeta: $('#end-meta'), endProgress: $('#end-progress'), endMemo: $('#end-memo'),
  statTime: $('#stat-time'), statSpires: $('#stat-spires'), statKills: $('#stat-kills'), statAccuracy: $('#stat-accuracy'), statSamples: $('#stat-samples'), statDamage: $('#stat-damage'),
  profileRank: $('#profile-rank'), profileProgress: $('#profile-progress'), profileXp: $('#profile-xp'),
  campaignProgress: $('#campaign-progress'), missionList: $('#mission-list'), difficultyList: $('#difficulty-list'), modifierList: $('#modifier-list'), loadoutWeapons: $('#loadout-weapons'), loadoutPerks: $('#loadout-perks'), deploymentSummary: $('#deployment-summary'),
  stratagemLoadout: $('#stratagem-loadout'),
  armoryRequisition: $('#armory-requisition'), weaponRack: $('#weapon-rack'), armorList: $('#armor-list'),
  armorySamples: $('#armory-samples'), attachmentList: $('#attachment-list'), moduleList: $('#module-list'),
  armoryMerit: $('#armory-merit'), serviceList: $('#service-list'), exchangeList: $('#exchange-list'),
  ledgerList: $('#ledger-list'), ledgerFront: $('#ledger-front'), ledgerRequisition: $('#ledger-requisition'), ledgerLiberated: $('#ledger-liberated'),
  directiveCard: $('#directive-card'), battleLog: $('#battle-log'),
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
  sentinel: SUPPORT_ART.sentinel,
  shrieker: ENEMY_ART.shrieker,
  burrower: ENEMY_ART.burrower,
  bloodPool: CARNAGE_ART.bloodPool,
  ...EXPANSION_ART,
  ...CAMPAIGN_ART,
  ...MAP_ART,
  ...MAP_DETAIL_ART,
  ...OBJECT_ANIMATION_ART,
  ...ISO_FLOOR_ART,
  ...ISO_ACTOR_ART,
  ...ISO_OBJECT_ANIMATION_ART,
};

const audio = new AudioEngine();
const params = new URLSearchParams(window.location.search);
const PROFILE_KEY = 'orbital-purge-profile-v2';
const defaultDeployment = () => ({ missionId: 'purge', difficultyId: 'standard', modifiers: [], weaponId: 'rifle', perkId: 'standard', armorId: 'vanguard', worldId: 'kestrel', stratagemIds: ['orbital', 'resupply'], attachmentId: 'none', campaignMissionId: null });
const defaultProfile = () => ({ xp: 0, runs: 0, wins: 0, requisition: 0, weaponId: 'rifle', unlockedWeapons: ['rifle', 'ripper', 'grinder', 'longspur'], armorId: 'vanguard', unlockedArmor: ['vanguard'], attachmentId: 'none', unlockedAttachments: ['none'], modules: [], sampleBank: 0, merit: 0, ledgerClaimed: [], profileTitle: '', testerMode: false, exchange: { cycle: null, bought: [] }, ledger: { selected: 'kestrel', liberation: Object.fromEntries(WORLD_ORDER.map((id) => [id, 0])) }, directive: null, battleLog: [], campaign: { completed: [] }, settings: { quality: 'high', screenShake: true } });
const state = {
  game: null, renderer: null, started: false, paused: false, modal: null, manualReturn: 'title',
  keys: new Set(), firingHeld: false, mouse: { sx: 0, sy: 0, inside: false },
  endTimer: null, endShown: false, announcementTimer: null, toastTimer: null, hudClock: 0,
  deployment: defaultDeployment(), profile: defaultProfile(), pips: [], _missionShown: null,
  dossierMissionId: null, creditsReturn: 'title', campaignRun: null,
  testerConfig: { worldId: 'kestrel', missionId: 'purge', difficultyId: 'standard', modifiers: [] },
};

function campaignUnlocked(missionId, completed = state.profile.campaign.completed) {
  return Boolean(state.profile.testerMode) || isCampaignMissionUnlocked(missionId, completed);
}

function updateTesterUi() {
  const on = Boolean(state.profile.testerMode);
  const titleButton = $('#btn-tester-title');
  if (titleButton) {
    titleButton.textContent = on ? 'Tester mode: ON' : 'Tester mode';
    titleButton.classList.toggle('is-on', on);
  }
  $('#btn-tester-sandbox')?.classList.toggle('hidden', !on);
}

function setTesterMode(enabled) {
  const profile = state.profile;
  profile.testerMode = Boolean(enabled);
  if (profile.testerMode) {
    profile.unlockedWeapons = [...WEAPON_ORDER];
    profile.unlockedArmor = [...ARMOR_ORDER];
    profile.unlockedAttachments = [...ATTACHMENT_ORDER];
    profile.modules = [...MODULE_ORDER];
    profile.xp = Math.max(profile.xp, 2500);
    profile.requisition = Math.max(profile.requisition, 999999);
    profile.sampleBank = Math.max(profile.sampleBank, 999999);
    profile.merit = Math.max(profile.merit, 999999);
    for (const id of WORLD_ORDER) profile.ledger.liberation[id] = 100;
    if (!WEAPON_DEFS[profile.weaponId] || !profile.unlockedWeapons.includes(profile.weaponId)) profile.weaponId = 'rifle';
    if (!ARMORS[profile.armorId] || !profile.unlockedArmor.includes(profile.armorId)) profile.armorId = 'vanguard';
    if (!ATTACHMENTS[profile.attachmentId] || !profile.unlockedAttachments.includes(profile.attachmentId)) profile.attachmentId = 'none';
  }
  saveProfile();
  updateTesterUi();
  if (state.modal === 'deployment') renderDeployment();
  else if (state.modal === 'armory') renderArmory();
  audio.click();
}

function openTesterSandbox() {
  if (state.started || state.modal !== 'deployment' || !state.profile.testerMode) return;
  state.modal = 'tester';
  state.testerConfig = {
    worldId: state.deployment.worldId, missionId: state.deployment.missionId,
    difficultyId: state.deployment.difficultyId, modifiers: [...state.deployment.modifiers].slice(0, 2),
    draftId: state.deployment.draftId || null,
  };
  refs.deployment.classList.add('hidden');
  refs.testerScreen.classList.remove('hidden');
  audio.click();
  renderTester();
}

function closeTesterSandbox() {
  refs.testerScreen.classList.add('hidden');
  state.modal = 'deployment';
  refs.deployment.classList.remove('hidden');
  renderDeployment();
}

function openFieldDrafts() {
  if (state.started || state.modal !== 'deployment') return;
  state.modal = 'drafts';
  refs.deployment.classList.add('hidden');
  const screen = $('#drafts-screen');
  screen.classList.remove('hidden');
  renderFieldDrafts();
  audio.click();
}
function closeFieldDrafts() {
  $('#drafts-screen').classList.add('hidden');
  state.modal = 'deployment';
  refs.deployment.classList.remove('hidden');
  renderDeployment();
}
function renderFieldDrafts() {
  $('#drafts-list').innerHTML = Object.values(LEVEL_DRAFTS || {}).map((draft) => `
    <button type="button" class="choice-btn tester-choice" data-draft-launch="${esc(draft.id)}">
      <strong>${esc(draft.title || draft.id)}</strong>
      <small>${esc(draft.layout)} · ${draft.terrain?.length || 0} terrain · ${draft.zones?.length || 0} zone(s) · ${draft.dynamicObjects?.length || 0} object(s) · ${draft.objectives?.length || 0} objective(s)</small>
      <small>${draft.objectives?.map((o) => esc(o.type || o.id)).join(' → ') || 'objectives'} · ${draft.rewards?.length || 0} authored reward(s)</small>
    </button>`).join('');
}
function handleFieldDraftsClick(event) {
  const button = event.target.closest('[data-draft-launch]');
  if (!button) return;
  const id = button.dataset.draftLaunch;
  if (!LEVEL_DRAFTS[id]) return;
  state.deployment.draftId = id;
  $('#drafts-screen').classList.add('hidden');
  state.modal = null;
  audio.click();
  startMatch({ sandbox: true });
}

function renderTester() {
  const c = state.testerConfig;
  const worldButtons = WORLD_ORDER.map((id) => {
    const world = WORLDS[id];
    return `<button type="button" class="choice-btn tester-choice${id === c.worldId ? ' is-selected' : ''}" data-tester-world="${id}">${esc(world.name)}<small>${esc(BIOMES[world.biome].name)} // ${esc(world.sector)}</small></button>`;
  }).join('');
  const missionButtons = MISSIONS.map((mission) => `<button type="button" class="choice-btn tester-choice${mission.id === c.missionId ? ' is-selected' : ''}" data-tester-mission="${esc(mission.id)}">${esc(mission.name)}<small>${esc(mission.brief)}</small></button>`).join('');
  const difficultyButtons = DIFFICULTIES.map((difficulty) => `<button type="button" class="choice-btn tester-choice${difficulty.id === c.difficultyId ? ' is-selected' : ''}" data-tester-difficulty="${esc(difficulty.id)}">${esc(difficulty.name)}<small>${esc(difficulty.brief)}</small></button>`).join('');
  const atLimit = c.modifiers.length >= 2;
  const modifierButtons = MODIFIERS.map((modifier) => {
    const on = c.modifiers.includes(modifier.id);
    return `<button type="button" class="choice-btn tester-choice${on ? ' is-selected' : ''}" data-tester-modifier="${esc(modifier.id)}"${!on && atLimit ? ' disabled' : ''}>${esc(modifier.name)}<small>${esc(modifier.brief)}</small></button>`;
  }).join('');
  const draftButtons = [
    `<button type="button" class="choice-btn tester-choice${!c.draftId ? ' is-selected' : ''}" data-tester-draft="">Standard sandbox<small>Generated layout + mission objectives</small></button>`,
    ...Object.values(LEVEL_DRAFTS || {}).map((draft) => `<button type="button" class="choice-btn tester-choice${c.draftId === draft.id ? ' is-selected' : ''}" data-tester-draft="${esc(draft.id)}">${esc(draft.title || draft.id)}<small>JSON: terrain · ${draft.dynamicObjects?.length || 0} objects · ${draft.triggers?.length || 0} trigger(s) · ${draft.objectives?.length || 0} objectives</small></button>`),
  ].join('');
  refs.testerOptions.innerHTML = `
    <div><div class="board-title"><span>WORLD</span><small>ALL SIX FRONTS</small></div><div class="tester-grid">${worldButtons}</div></div>
    <div><div class="board-title"><span>MISSION</span><small>ALL MISSION LOOPS</small></div><div class="tester-grid">${missionButtons}</div></div>
    <div><div class="board-title"><span>Difficulty</span><small>ALL THREAT TIERS</small></div><div class="tester-grid">${difficultyButtons}</div></div>
    <div><div class="board-title"><span>CONDITIONS</span><small>UP TO 2</small></div><div class="tester-grid">${modifierButtons}</div></div>
    <div><div class="board-title"><span>LEVEL DRAFT</span><small>JSON AUTHORING PREVIEW</small></div><div class="tester-grid">${draftButtons}</div></div>`;
}

function handleTesterClick(event) {
  const c = state.testerConfig;
  const world = event.target.closest('[data-tester-world]');
  if (world) { c.worldId = world.dataset.testerWorld; audio.click(); renderTester(); return; }
  const mission = event.target.closest('[data-tester-mission]');
  if (mission) { c.missionId = mission.dataset.testerMission; audio.click(); renderTester(); return; }
  const difficulty = event.target.closest('[data-tester-difficulty]');
  if (difficulty) { c.difficultyId = difficulty.dataset.testerDifficulty; audio.click(); renderTester(); return; }
  const modifier = event.target.closest('[data-tester-modifier]');
  if (modifier && !modifier.disabled) {
    const id = modifier.dataset.testerModifier;
    const index = c.modifiers.indexOf(id);
    if (index >= 0) c.modifiers.splice(index, 1);
    else if (c.modifiers.length < 2) c.modifiers.push(id);
    audio.click(); renderTester();
  }
  const draft = event.target.closest('[data-tester-draft]');
  if (draft) { c.draftId = draft.dataset.testerDraft || null; audio.click(); renderTester(); return; }
}

function startTesterSandbox() {
  if (state.started || !state.profile.testerMode) return;
  const c = state.testerConfig;
  const dep = state.deployment;
  dep.missionId = c.missionId;
  dep.difficultyId = c.difficultyId;
  dep.modifiers = [...c.modifiers];
  dep.worldId = c.worldId;
  dep.draftId = c.draftId || null;
  refs.testerScreen.classList.add('hidden');
  state.modal = null;
  audio.click();
  startMatch({ sandbox: true });
}

function loadProfile() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
    if (raw && Number.isFinite(raw.xp)) {
      const profile = { ...defaultProfile(), ...raw, xp: Math.max(0, raw.xp) };
      profile.requisition = Math.max(0, Number(profile.requisition) || 0);
      const unlocked = Array.isArray(profile.unlockedArmor) ? profile.unlockedArmor.filter((id) => ARMORS[id]) : [];
      profile.unlockedArmor = [...new Set(['vanguard', ...unlocked])];
      if (!profile.unlockedArmor.includes(profile.armorId) || !ARMORS[profile.armorId]) profile.armorId = 'vanguard';
      profile.sampleBank = Math.max(0, Number(profile.sampleBank) || 0);
      const unlockedAttachments = Array.isArray(profile.unlockedAttachments) ? profile.unlockedAttachments.filter((id) => ATTACHMENTS[id]) : [];
      profile.unlockedAttachments = [...new Set(['none', ...unlockedAttachments])];
      if (!profile.unlockedAttachments.includes(profile.attachmentId) || !ATTACHMENTS[profile.attachmentId]) profile.attachmentId = 'none';
      profile.modules = Array.isArray(profile.modules) ? [...new Set(profile.modules.filter((id) => MODULES[id]))] : [];
      profile.merit = Math.max(0, Number(profile.merit) || 0);
      profile.ledgerClaimed = Array.isArray(profile.ledgerClaimed) ? [...new Set(profile.ledgerClaimed.filter((id) => SERVICE_TRACK.some((s) => s.id === id)))] : [];
      profile.profileTitle = typeof profile.profileTitle === 'string' ? profile.profileTitle : '';
      const rawExchange = raw.exchange && typeof raw.exchange === 'object' ? raw.exchange : {};
      profile.exchange = { cycle: String(rawExchange.cycle || ''), bought: Array.isArray(rawExchange.bought) ? [...new Set(rawExchange.bought.filter((id) => EXCHANGE_OFFERS.some((o) => o.id === id)))] : [] };
      const rawLedger = profile.ledger && typeof profile.ledger === 'object' ? profile.ledger : {};
      const liberation = {};
      for (const id of WORLD_ORDER) liberation[id] = Math.max(0, Math.min(100, Number(rawLedger.liberation?.[id]) || 0));
      profile.ledger = { selected: WORLD_ORDER.includes(rawLedger.selected) ? rawLedger.selected : 'kestrel', liberation };
      profile.battleLog = Array.isArray(raw.battleLog) ? raw.battleLog.filter((e) => e && typeof e.text === 'string').slice(0, 12) : [];
      profile.campaign = { completed: Array.isArray(raw.campaign?.completed) ? [...new Set(raw.campaign.completed.filter((id) => getCampaignMission(id)))] : [] };
      const unlockedWeapons = Array.isArray(profile.unlockedWeapons) ? profile.unlockedWeapons.filter((id) => WEAPON_DEFS[id]) : [];
      profile.unlockedWeapons = [...new Set(['rifle', 'ripper', 'grinder', 'longspur', ...unlockedWeapons])];
      if (isCampaignComplete(profile.campaign.completed) && !profile.unlockedWeapons.includes('warden')) profile.unlockedWeapons.push('warden');
      if (!WEAPON_DEFS[profile.weaponId] || !profile.unlockedWeapons.includes(profile.weaponId)) profile.weaponId = 'rifle';
      profile.testerMode = Boolean(profile.testerMode);
      const rawSettings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
      profile.settings = {
        quality: ['high', 'balanced', 'performance'].includes(rawSettings.quality) ? rawSettings.quality : 'high',
        screenShake: rawSettings.screenShake !== false,
      };
      profile.directive = raw.directive && typeof raw.directive === 'object'
        ? { cycle: String(raw.directive.cycle || ''), progress: Math.max(0, Number(raw.directive.progress) || 0), claimed: Boolean(raw.directive.claimed) }
        : null;
      return profile;
    }
  } catch { /* localStorage may be unavailable in a restricted embed */ }
  return defaultProfile();
}
function saveProfile() {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(state.profile)); } catch { /* non-fatal */ }
}
function rankState(xp = state.profile.xp) {
  const rank = rankForXp(xp);
  const index = RANKS.findIndex((r) => r.level === rank.level);
  const next = RANKS[index + 1] || null;
  const progress = next ? Math.max(0, Math.min(1, (xp - rank.minXp) / (next.minXp - rank.minXp))) : 1;
  return { rank, next, progress };
}
function objectiveWord(unit, count = 2) {
  const u = String(unit || 'objective').toLowerCase();
  if (count === 1) return u;
  return u === 'cache' ? 'caches' : `${u}s`;
}
function isWorldUnlocked(id) {
  const index = WORLD_ORDER.indexOf(id);
  if (index <= 0) return true;
  return (state.profile.ledger.liberation[WORLD_ORDER[index - 1]] || 0) >= 100;
}
function directiveCycle(now = Date.now()) {
  return String(Math.floor((now - Date.UTC(2024, 0, 1)) / 604800000));
}
function directiveForCycle(cycle) {
  let h = 2166136261;
  for (let i = 0; i < cycle.length; i++) { h ^= cycle.charCodeAt(i); h = Math.imul(h, 16777619); }
  return DIRECTIVES[(h >>> 0) % DIRECTIVES.length];
}
function ensureDirective(profile) {
  const cycle = directiveCycle();
  if (!profile.directive || profile.directive.cycle !== cycle) profile.directive = { cycle, progress: 0, claimed: false };
  return directiveForCycle(cycle);
}
function ensureExchange(profile) {
  const cycle = directiveCycle();
  if (!profile.exchange || profile.exchange.cycle !== cycle) profile.exchange = { cycle, bought: [] };
  return profile.exchange;
}

function isActive() {
  return Boolean(state.started && !state.paused && state.modal !== 'manual' && state.game?.status === 'playing');
}
function formatTime(sec) {
  const n = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

function loadImage(relative, attempt = 0) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      if (attempt < 3) {
        setTimeout(() => loadImage(relative, attempt + 1).then(resolve), 220 * (attempt + 1));
        return;
      }
      console.warn('[ORBITAL PURGE] Missing art:', relative);
      resolve(null);
    };
    const url = new URL(assetUrl(relative), window.location.href);
    if (attempt > 0) url.searchParams.set('retry', String(attempt));
    img.src = url.href;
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
      layout: meta.layout || 'row-major', slotsPerDirection: meta.slotsPerDirection || 0,
    };
  }
  return packs;
}
async function loadIsoActors() {
  const packs = {};
  for (const [id, meta] of Object.entries(ISO_ACTORS)) {
    const atlas = await loadImage(meta.image);
    if (atlas) packs[id] = { ...meta, atlas };
  }
  return packs;
}
async function loadIsoVfx(id) {
  try {
    const spec = ISO_VFX[id];
    if (!spec) return null;
    const image = await loadImage(spec.image);
    if (!image || !Array.isArray(spec.meta?.frames)) return null;
    return { image, frames: spec.meta.frames, meta: spec.meta.meta || {} };
  } catch (error) {
    console.warn('[ORBITAL PURGE] Isometric VFX missing:', id, error.message);
    return null;
  }
}
async function loadCarnageVfx(def) {
  if (!def?.meta) return null;
  const image = await loadImage(def.image);
  if (!image) return null;
  return { image, frames: def.meta.frames, meta: def.meta.meta || {} };
}
async function loadUpgradeVfx() {
  const packs = {};
  for (const [id, spec] of Object.entries(UPGRADE_VFX)) {
    const image = await loadImage(spec.image);
    if (image) packs[id] = { ...spec, image };
  }
  return packs;
}
async function loadUpgradeNormals() {
  const floor = {};
  for (const [theme, spec] of Object.entries(UPGRADE_NORMALS.floor)) {
    const image = await loadImage(spec.image);
    if (image) floor[theme] = { ...spec, image };
  }
  const idleSpec = UPGRADE_NORMALS.playerIdle;
  const idleImage = await loadImage(idleSpec.image);
  return { convention: UPGRADE_NORMALS.convention, floor, playerIdle: idleImage ? { ...idleSpec, image: idleImage } : null };
}
async function loadArt() {
  const sprites = {};
  const entries = Object.entries(ART);
  // Ember's asset endpoint can drop images when dozens are requested at once.
  // Load in small batches and retry transient failures so every sprite arrives.
  for (let i = 0; i < entries.length; i += 4) {
    await Promise.all(entries.slice(i, i + 4).map(async ([key, file]) => { sprites[key] = await loadImage(file); }));
  }
  const orbital = await loadVfx('orbital-impact');
  const ichor = await loadVfx('ichor-burst');
  const gore = await loadCarnageVfx(CARNAGE_VFX.gore);
  const blood = await loadCarnageVfx(CARNAGE_VFX.blood);
  const orbitalIso = await loadIsoVfx('orbital-impact');
  const ichorIso = await loadIsoVfx('ichor-burst');
  const goreIso = await loadIsoVfx('gore-burst');
  const bloodIso = await loadIsoVfx('blood-spurt');
  const directional = await loadDirectional();
  const isoActors = await loadIsoActors();
  const upgradeVfx = await loadUpgradeVfx();
  const normals = await loadUpgradeNormals();
  return { sprites, vfx: { orbital, ichor, gore, blood, orbitalIso, ichorIso, goreIso, bloodIso, upgradeVfx }, directional, isoActors, normals };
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

// ── Deployment board & persistent Vanguard profile ──────────────────────────
function selectedMission() {
  return MISSIONS.find((m) => m.id === state.deployment.missionId) || MISSIONS[0];
}

function renderDeployment() {
  const d = state.deployment;
  const profile = state.profile;
  const rs = rankState();
  updateTesterUi();
  if ((PERKS[d.perkId]?.minRank || 1) > rs.rank.level) d.perkId = 'standard';
  if (!WEAPON_DEFS[d.weaponId] || !profile.unlockedWeapons.includes(d.weaponId)) d.weaponId = 'rifle';
  if (!ARMORS[d.armorId] || !profile.unlockedArmor.includes(d.armorId)) d.armorId = 'vanguard';
  if (!ATTACHMENTS[d.attachmentId] || !profile.unlockedAttachments.includes(d.attachmentId)) d.attachmentId = 'none';
  let campaignMission = d.campaignMissionId ? getCampaignMission(d.campaignMissionId) : null;
  if (campaignMission && !campaignUnlocked(campaignMission.id, profile.campaign.completed)) {
    campaignMission = null;
    d.campaignMissionId = null;
  }
  if (!campaignMission) {
    campaignMission = nextCampaignMission(profile.campaign.completed) || CAMPAIGN.missions[CAMPAIGN.missions.length - 1];
    d.campaignMissionId = campaignMission.id;
  }
  d.missionId = campaignMission.missionId;
  d.difficultyId = campaignMission.difficultyId;
  d.modifiers = [...campaignMission.modifiers];
  d.worldId = campaignMission.worldId;
  if (!Array.isArray(d.stratagemIds)) d.stratagemIds = ['orbital', 'resupply'];
  d.stratagemIds = [...new Set(d.stratagemIds.filter((id) => LOADOUT_STRATAGEMS.includes(id)))].slice(0, STRATAGEM_SLOT_LIMIT);
  if (!d.stratagemIds.length) d.stratagemIds = ['orbital', 'resupply'];
  const mission = selectedMission();
  const difficulty = DIFFICULTIES.find((x) => x.id === d.difficultyId) || DIFFICULTIES[1];
  refs.campaignStrip.classList.remove('hidden');
  refs.campaignStrip.innerHTML = `<span class="eyebrow">CAMPAIGN ${esc(CAMPAIGN.order)} // ${esc(campaignMission.code)} // ${esc(campaignMission.title)}</span>
    <strong>${esc(campaignMission.briefing)}</strong>
    <small>${campaignMission.objectives.map((objective) => esc(objective)).join(' · ')}</small>`;

  refs.profileRank.textContent = `${rs.rank.title} // LEVEL ${rs.rank.level}`;
  refs.profileXp.textContent = `${profile.xp} XP${profile.wins ? ` · ${profile.wins}/${profile.runs} EXTRACTIONS` : profile.runs ? ` · ${profile.runs} DROPS` : ''}`;
  refs.profileProgress.style.width = `${Math.round(rs.progress * 100)}%`;

  const completedCampaignCount = profile.campaign.completed.length;
  const upcomingMission = nextCampaignMission(profile.campaign.completed);
  refs.campaignProgress.innerHTML = `<div class="campaign-progress-head"><span class="eyebrow">CAMPAIGN ${esc(CAMPAIGN.order)} // ${esc(CAMPAIGN.title)}</span><strong>${completedCampaignCount} / ${CAMPAIGN.missions.length}</strong></div>
    <div class="campaign-progress-bar"><i style="width:${Math.round((completedCampaignCount / CAMPAIGN.missions.length) * 100)}%"></i></div>
    <small>${upcomingMission ? 'NEXT MISSION' : 'CAMPAIGN COMPLETE'}<b>${upcomingMission ? esc(upcomingMission.title) : ''}</b></small>`;

  refs.missionList.innerHTML = CAMPAIGN.missions.map((missionEntry, index) => {
    const missionUnlocked = campaignUnlocked(missionEntry.id, profile.campaign.completed);
    const missionDone = profile.campaign.completed.includes(missionEntry.id);
    const requiredMission = index > 0 ? CAMPAIGN.missions[index - 1] : null;
    return `
    <button type="button" class="mission-card${missionEntry.id === campaignMission.id ? ' is-selected' : ''}${missionDone ? ' is-done' : ''}" data-deployment-campaign="${esc(missionEntry.id)}" aria-pressed="${missionEntry.id === campaignMission.id}"${missionUnlocked ? '' : ' disabled'}>
      <strong>${esc(missionEntry.title)}</strong><span class="mission-code">${esc(missionEntry.code)}</span>
      <small>${esc(missionEntry.briefing)}</small>
      <span class="mission-reward">${esc(WORLDS[missionEntry.worldId].name)}${missionDone ? ' · COMPLETE' : missionUnlocked ? ' · READY' : ''}</span>
      ${missionUnlocked ? '' : `<span class="mission-lock"><span>LOCKED — COMPLETE</span><strong>${esc(requiredMission.title)}</strong></span>`}
    </button>`;
  }).join('');

  refs.difficultyList.innerHTML = DIFFICULTIES.map((x) => `
    <button type="button" class="choice-btn${x.id === d.difficultyId ? ' is-selected' : ''}" data-difficulty="${esc(x.id)}" aria-pressed="${x.id === d.difficultyId}"${campaignMission ? ' disabled' : ''}>
      ${esc(x.name)}<small>${esc(x.brief)}</small>
    </button>`).join('');

  const atLimit = d.modifiers.length >= 2;
  refs.modifierList.innerHTML = MODIFIERS.map((m) => {
    const on = d.modifiers.includes(m.id);
    return `<button type="button" class="modifier-btn${on ? ' is-selected' : ''}" data-modifier="${esc(m.id)}" aria-pressed="${on}"${campaignMission || (!on && atLimit) ? ' disabled' : ''}>${esc(m.name)}<small>${esc(m.brief)}</small></button>`;
  }).join('');

  const stratLimit = d.stratagemIds.length >= STRATAGEM_SLOT_LIMIT;
  refs.stratagemLoadout.innerHTML = STRATAGEMS.filter((s) => LOADOUT_STRATAGEMS.includes(s.id)).map((s) => {
    const on = d.stratagemIds.includes(s.id);
    return `<button type="button" class="strat-pick${on ? ' is-selected' : ''}" data-loadout-strat="${s.id}" aria-pressed="${on}"${!on && stratLimit ? ' disabled' : ''}>
      <img src="${esc(assetUrl(s.icon))}" alt=""><span><strong>${esc(s.name)}</strong><small>${codeGlyphs(s.code)}</small></span>
    </button>`;
  }).join('');

  refs.loadoutWeapons.innerHTML = WEAPON_ORDER.filter((id) => profile.unlockedWeapons.includes(id)).map((id) => {
    const def = WEAPON_DEFS[id];
    const label = def.loadoutLabel || def.name.replace('PULSE RIFLE', 'PULSE');
    return `<button type="button" class="loadout-weapon${id === d.weaponId ? ' is-selected' : ''}" data-weapon="${esc(id)}" aria-pressed="${id === d.weaponId}">
      <img src="${esc(assetUrl(def.icon))}" alt=""><strong>${esc(label)}</strong><small>${esc(def.hudState)}</small>
    </button>`;
  }).join('');

  refs.loadoutPerks.innerHTML = PERK_ORDER.map((id) => {
    const perk = PERKS[id];
    const locked = rs.rank.level < perk.minRank;
    return `<button type="button" class="perk-btn${id === d.perkId ? ' is-selected' : ''}" data-perk="${esc(id)}" aria-pressed="${id === d.perkId}"${locked ? ' disabled' : ''}>
      ${esc(perk.name)}${locked ? ` <span class="perk-lock">LOCKED // RANK ${perk.minRank}</span>` : ''}<small>${esc(perk.desc)}</small>
    </button>`;
  }).join('');

  const conditions = d.modifiers.map((id) => MODIFIERS.find((m) => m.id === id)?.name).filter(Boolean);
  const estimate = Math.round(mission.xpBase * difficulty.xpMult * (1 + 0.15 * d.modifiers.length));
  const attachmentLabel = ATTACHMENTS[d.attachmentId].name;
  const moduleLabel = profile.modules.length ? profile.modules.map((id) => MODULES[id].name).join(' + ') : 'NO MODULES';
  const summaryMissionName = campaignMission ? campaignMission.title : mission.name;
  refs.deploymentSummary.innerHTML = `<strong>${esc(WORLDS[d.worldId].name)}</strong> // <strong>${esc(summaryMissionName)}</strong> // ${esc(difficulty.name)} // ${esc(WEAPON_DEFS[d.weaponId].name)} // ${esc(PERKS[d.perkId].name)} // ${esc(ARMORS[d.armorId].name)} // ${esc(BIOMES[WORLDS[d.worldId].biome].name)} // SUPPORT: ${esc(d.stratagemIds.map((id) => STRATAGEMS.find((s) => s.id === id)?.short || id).join(' + '))}<br>
    ${esc(attachmentLabel)} // MODULES: ${esc(moduleLabel)}<br>
    ${conditions.length ? `CONDITIONS: ${esc(conditions.join(' · '))}` : 'CLEAN DROP — no tactical conditions.'} · deployment yield <strong>~${estimate} XP</strong>${profile.wins ? ` · ${profile.wins} extraction${profile.wins === 1 ? '' : 's'}` : ''}`;
}

function openDeployment() {
  if (state.started) return;
  state.modal = 'deployment';
  refs.title.classList.add('hidden');
  refs.deployment.classList.remove('hidden');
  refs.manual.classList.add('hidden');
  refs.pause.classList.add('hidden');
  refs.end.classList.add('hidden');
  renderDeployment();
}

function closeDeployment() {
  refs.deployment.classList.add('hidden');
  if (state.modal === 'deployment') state.modal = null;
  if (!state.started) refs.title.classList.remove('hidden');
}

function renderArmory() {
  const profile = state.profile;
  refs.armoryRequisition.textContent = String(profile.requisition);
  refs.weaponRack.innerHTML = WEAPON_ORDER.map((id) => {
    const weapon = WEAPON_DEFS[id];
    const owned = profile.unlockedWeapons.includes(id);
    const selected = state.deployment.weaponId === id;
    const acquisition = WEAPON_ACQUISITION[id] || { type: 'issue' };
    let action = owned ? (selected ? 'EQUIPPED' : 'EQUIP') : '';
    let affordable = owned;
    if (!owned) {
      if (acquisition.type === 'requisition') {
        affordable = profile.requisition >= acquisition.costReq;
        action = affordable ? `UNLOCK — ${acquisition.costReq} REQ` : `NEED ${acquisition.costReq} REQ`;
      } else if (acquisition.type === 'mixed') {
        affordable = profile.requisition >= acquisition.costReq && profile.sampleBank >= acquisition.costSamples;
        const cost = `${acquisition.costReq} REQ + ${acquisition.costSamples} S`;
        action = affordable ? `UNLOCK — ${cost}` : `NEED ${cost}`;
      } else if (acquisition.type === 'service') {
        action = `LOCKED — SERVICE LEDGER ${acquisition.merit} MERIT`;
      } else if (acquisition.type === 'campaign') {
        action = 'LOCKED — COMPLETE FALLOW CROWN';
      }
    }
    return `<button type="button" class="weapon-card${selected ? ' is-selected' : ''}${owned ? ' is-own' : ''}" data-armory-weapon="${esc(id)}" data-acquisition="${esc(acquisition.type)}" aria-pressed="${selected}"${!owned && !affordable ? ' disabled' : ''}>
      <img class="weapon-card-icon" src="${esc(assetUrl(weapon.icon))}" alt="">
      <span class="weapon-card-copy"><span class="weapon-card-head"><strong>${esc(weapon.name)}</strong><em>${esc(weapon.hudState)}</em></span>
      <span class="weapon-card-stats">${weapon.damage} DMG · ${weapon.magSize} / ${weapon.reserveMax}</span>
      <span class="weapon-card-action">${esc(action)}</span></span>
    </button>`;
  }).join('');
  const armorIcons = { vanguard: 'armory-expansion/art/armor-vanguard.png', runner: 'armory-expansion/art/armor-runner.png', bulwark: 'armory-expansion/art/armor-bulwark.png', cinderVeil: 'armory-expansion/art/armor-cinder-veil.png', quarryWarden: 'armory-expansion/art/armor-quarry-warden.png' };
  refs.armorList.innerHTML = ARMOR_ORDER.map((id) => {
    const armor = ARMORS[id];
    const owned = profile.unlockedArmor.includes(id);
    const selected = state.deployment.armorId === id;
    const affordable = owned || profile.requisition >= armor.cost;
    const action = owned ? (selected ? 'EQUIPPED' : 'EQUIP') : (affordable ? `UNLOCK — ${armor.cost} REQ` : `NEED ${armor.cost} REQ`);
    return `<button type="button" class="armor-card armor-${id}${selected ? ' is-selected' : ''}" data-armor="${id}" aria-pressed="${selected}"${!affordable ? ' disabled' : ''}>
      <span class="armor-card-top"><img class="armor-icon" src="${esc(assetUrl(armorIcons[id]))}" alt=""><span class="armor-card-head"><strong>${esc(armor.name)}</strong><em>${esc(armor.className)}</em></span></span>
      <span class="armor-passive">${esc(armor.passive)}</span>
      <span class="armor-desc">${esc(armor.desc)}</span>
      <span class="armor-action">${esc(action)}</span>
    </button>`;
  }).join('');
  refs.armorySamples.textContent = String(profile.sampleBank);
  refs.armoryMerit.textContent = String(profile.merit);
  const attachmentIcons = { optic: 'iconOptic', brake: 'iconBrake', match: 'iconMatch' };
  const moduleIcons = { targeting: 'iconTargeting', supply: 'iconSupply', plating: 'iconPlating' };
  refs.attachmentList.innerHTML = ATTACHMENT_ORDER.map((id) => {
    const item = ATTACHMENTS[id];
    const owned = profile.unlockedAttachments.includes(id);
    const selected = state.deployment.attachmentId === id;
    const affordable = owned || profile.requisition >= item.cost;
    const action = owned ? (selected ? 'EQUIPPED' : 'EQUIP') : (affordable ? `UNLOCK — ${item.cost} REQ` : `NEED ${item.cost} REQ`);
    const icon = attachmentIcons[id] ? EXPANSION_ART[attachmentIcons[id]] : null;
    return `<button type="button" class="mod-card${selected ? ' is-selected' : ''}" data-attachment="${id}" aria-pressed="${selected}"${!affordable ? ' disabled' : ''}>
      ${icon ? `<img class="mod-icon" src="${esc(assetUrl(icon))}" alt="">` : ''}
      <span class="mod-head"><strong>${esc(item.name)}</strong><small>${esc(action)}</small></span>
      <span class="mod-desc">${esc(item.desc)}</span>
    </button>`;
  }).join('');
  refs.moduleList.innerHTML = MODULE_ORDER.map((id) => {
    const item = MODULES[id];
    const owned = profile.modules.includes(id);
    const affordable = profile.sampleBank >= item.costSamples && profile.requisition >= item.costReq;
    const action = owned ? 'INSTALLED' : (affordable ? `INSTALL — ${item.costSamples} S / ${item.costReq} REQ` : `NEED ${item.costSamples} S + ${item.costReq} REQ`);
    const icon = moduleIcons[id] ? EXPANSION_ART[moduleIcons[id]] : null;
    return `<button type="button" class="mod-card${owned ? ' is-own' : ''}" data-module="${id}"${!owned && !affordable ? ' disabled' : ''}>
      ${icon ? `<img class="mod-icon" src="${esc(assetUrl(icon))}" alt="">` : ''}
      <span class="mod-head"><strong>${esc(item.name)}</strong><small>${esc(action)}</small></span>
      <span class="mod-desc">${esc(item.desc)}</span>
    </button>`;
  }).join('');
  refs.serviceList.innerHTML = SERVICE_TRACK.map((tier) => {
    const claimed = profile.ledgerClaimed.includes(tier.id);
    const unlocked = profile.merit >= tier.threshold;
    const action = claimed ? 'CLAIMED' : unlocked ? 'CLAIM REWARD' : `LOCKED — NEED ${tier.threshold} MERIT`;
    return `<button type="button" class="mod-card${claimed ? ' is-own' : ''}" data-service="${tier.id}"${claimed || !unlocked ? ' disabled' : ''}>
      <span class="mod-head"><strong>${esc(tier.title)}</strong><small>${esc(tier.threshold)} MERIT · ${esc(action)}</small></span>
      <span class="mod-desc">${esc(tier.desc)}</span>
    </button>`;
  }).join('');
  const exchange = ensureExchange(profile);
  refs.exchangeList.innerHTML = EXCHANGE_OFFERS.map((offer) => {
    const bought = exchange.bought.includes(offer.id);
    const cost = [offer.costReq ? `${offer.costReq} REQ` : null, offer.costSamples ? `${offer.costSamples} SAMPLES` : null].filter(Boolean).join(' + ');
    const affordable = (!offer.costReq || profile.requisition >= offer.costReq) && (!offer.costSamples || profile.sampleBank >= offer.costSamples);
    const action = bought ? 'BOUGHT THIS WEEK' : affordable ? `BUY — ${cost}` : `NEED ${cost}`;
    return `<button type="button" class="mod-card${bought ? ' is-own' : ''}" data-exchange="${offer.id}"${bought || !affordable ? ' disabled' : ''}>
      <span class="mod-head"><strong>${esc(offer.name)}</strong><small>${esc(action)}</small></span>
      <span class="mod-desc">${esc(offer.desc)}</span>
    </button>`;
  }).join('');
}

function openArmory() {
  if (state.started || state.modal !== 'deployment') return;
  state.modal = 'armory';
  refs.deployment.classList.add('hidden');
  refs.armory.classList.remove('hidden');
  renderArmory();
}

function closeArmory() {
  refs.armory.classList.add('hidden');
  state.modal = 'deployment';
  refs.deployment.classList.remove('hidden');
  renderDeployment();
}

function handleArmoryClick(event) {
  const profile = state.profile;
  const weaponCard = event.target.closest('[data-armory-weapon]');
  if (weaponCard && !weaponCard.disabled) {
    const id = weaponCard.dataset.armoryWeapon;
    if (!WEAPON_DEFS[id]) return;
    if (!profile.unlockedWeapons.includes(id)) {
      const acquisition = WEAPON_ACQUISITION[id] || {};
      if (acquisition.type === 'requisition') {
        if (profile.requisition < acquisition.costReq) return;
        profile.requisition -= acquisition.costReq;
      } else if (acquisition.type === 'mixed') {
        if (profile.requisition < acquisition.costReq || profile.sampleBank < acquisition.costSamples) return;
        profile.requisition -= acquisition.costReq;
        profile.sampleBank -= acquisition.costSamples;
      } else return;
      profile.unlockedWeapons.push(id);
    }
    state.deployment.weaponId = id;
    profile.weaponId = id;
    saveProfile(); audio.click(); renderArmory();
    return;
  }
  const armorCard = event.target.closest('[data-armor]');
  if (armorCard && !armorCard.disabled) {
    const id = armorCard.dataset.armor;
    const armor = ARMORS[id];
    if (!armor) return;
    if (!profile.unlockedArmor.includes(id)) {
      if (profile.requisition < armor.cost) return;
      profile.requisition -= armor.cost;
      profile.unlockedArmor.push(id);
    }
    state.deployment.armorId = id;
    profile.armorId = id;
    saveProfile(); audio.click(); renderArmory();
    return;
  }
  const attachmentCard = event.target.closest('[data-attachment]');
  if (attachmentCard && !attachmentCard.disabled) {
    const id = attachmentCard.dataset.attachment;
    const item = ATTACHMENTS[id];
    if (!item) return;
    if (!profile.unlockedAttachments.includes(id)) {
      if (profile.requisition < item.cost) return;
      profile.requisition -= item.cost;
      profile.unlockedAttachments.push(id);
    }
    state.deployment.attachmentId = id;
    profile.attachmentId = id;
    saveProfile(); audio.click(); renderArmory();
    return;
  }
  const moduleCard = event.target.closest('[data-module]');
  if (moduleCard && !moduleCard.disabled) {
    const id = moduleCard.dataset.module;
    const item = MODULES[id];
    if (!item || profile.modules.includes(id)) return;
    if (profile.sampleBank < item.costSamples || profile.requisition < item.costReq) return;
    profile.sampleBank -= item.costSamples;
    profile.requisition -= item.costReq;
    profile.modules.push(id);
    saveProfile(); audio.click(); renderArmory();
    return;
  }
  const serviceCard = event.target.closest('[data-service]');
  if (serviceCard && !serviceCard.disabled) {
    const tier = SERVICE_TRACK.find((t) => t.id === serviceCard.dataset.service);
    if (!tier || profile.ledgerClaimed.includes(tier.id) || profile.merit < tier.threshold) return;
    profile.ledgerClaimed.push(tier.id);
    if (tier.type === 'attachment' && !profile.unlockedAttachments.includes(tier.value)) profile.unlockedAttachments.push(tier.value);
    else if (tier.type === 'module' && !profile.modules.includes(tier.value)) profile.modules.push(tier.value);
    else if (tier.type === 'requisition') profile.requisition += tier.value;
    else if (tier.type === 'title') profile.profileTitle = tier.value;
    else if (tier.type === 'weapon' && !profile.unlockedWeapons.includes(tier.value)) profile.unlockedWeapons.push(tier.value);
    saveProfile(); audio.click(); renderArmory();
    return;
  }
  const exchangeCard = event.target.closest('[data-exchange]');
  if (exchangeCard && !exchangeCard.disabled) {
    const offer = EXCHANGE_OFFERS.find((o) => o.id === exchangeCard.dataset.exchange);
    const exchange = ensureExchange(profile);
    if (!offer || exchange.bought.includes(offer.id)) return;
    if ((offer.costReq && profile.requisition < offer.costReq) || (offer.costSamples && profile.sampleBank < offer.costSamples)) return;
    if (offer.costReq) profile.requisition -= offer.costReq;
    if (offer.costSamples) profile.sampleBank -= offer.costSamples;
    if (offer.grantSamples) profile.sampleBank += offer.grantSamples;
    if (offer.grantReq) profile.requisition += offer.grantReq;
    if (offer.grantXp) profile.xp += offer.grantXp;
    exchange.bought.push(offer.id);
    saveProfile(); audio.click(); renderArmory();
  }
}

function renderLedger() {
  const profile = state.profile;
  const ledger = profile.ledger;
  const liberated = WORLD_ORDER.filter((id) => ledger.liberation[id] >= 100).length;
  const viewedWorldId = WORLD_ORDER.includes(ledger.selected) ? ledger.selected : WORLD_ORDER[0];
  refs.ledgerRequisition.textContent = String(profile.requisition);
  refs.ledgerLiberated.textContent = `${liberated} / ${WORLD_ORDER.length}`;
  refs.ledgerFront.textContent = WORLDS[viewedWorldId].name;
  refs.ledgerList.innerHTML = WORLD_ORDER.map((id, index) => {
    const world = WORLDS[id];
    const progress = ledger.liberation[id] || 0;
    const unlocked = isWorldUnlocked(id);
    const selected = viewedWorldId === id;
    const complete = progress >= 100;
    return `<button type="button" class="world-card${selected ? ' is-selected' : ''}${complete ? ' is-liberated' : ''}" data-world="${id}" ${!unlocked ? 'disabled' : ''}>
      <span class="world-orbit"><i class="world-planet" style="--wa:${world.colorA};--wb:${world.colorB}"></i><b>${String(index + 1).padStart(2, '0')}</b></span>
      <span class="world-copy">
        <span class="world-tag">${esc(world.sector)} // ${esc(world.threat)} // ${esc(BIOMES[world.biome].name)}</span>
        <strong>${esc(world.name)}</strong>
        <small>${esc(world.blurb)}</small>
        <span class="world-bar"><i style="width:${progress}%"></i></span>
        <span class="world-status">${!unlocked ? 'LINK LOCKED — LIBERATE PREVIOUS FRONT' : complete ? 'LIBERATED' : progress > 0 ? `CONTESTED — ${progress}%` : 'UNCLAIMED — 0%'}</span>
      </span>
      <span class="world-select">${selected ? 'LEDGER FOCUS' : unlocked ? 'VIEW FRONT' : 'LOCKED'}</span>
    </button>`;
  }).join('');
  const directive = ensureDirective(profile);
  const dProgress = Math.min(directive.target, profile.directive.progress || 0);
  const dPct = Math.round((dProgress / directive.target) * 100);
  refs.directiveCard.innerHTML = `<div class="directive-head"><strong>${esc(directive.title)}</strong><span>${dProgress} / ${directive.target}</span></div>
    <p>${esc(directive.desc)}</p>
    <div class="world-bar"><i style="width:${dPct}%"></i></div>
    <small class="${profile.directive.claimed ? 'is-done' : ''}">${profile.directive.claimed ? `COMPLETE — +${directive.rewardXp} XP / +${directive.rewardReq} REQ paid` : `REWARD: +${directive.rewardXp} XP +${directive.rewardReq} REQ · local weekly directive`}</small>`;
  refs.battleLog.innerHTML = profile.battleLog.length
    ? profile.battleLog.map((e) => {
      const when = typeof e.t === 'string' ? e.t.slice(5, 16).replace('T', ' ') : '';
      return `<div class="battle-entry"><time>${esc(when)}</time><span>${esc(e.text)}</span></div>`;
    }).join('')
    : '<div class="battle-empty">No entries yet. Extract or fall in the valley to write the first line.</div>';
}

function openLedger() {
  if (state.started || state.modal !== 'deployment') return;
  state.modal = 'ledger';
  refs.deployment.classList.add('hidden');
  refs.ledger.classList.remove('hidden');
  renderLedger();
}

function closeLedger() {
  refs.ledger.classList.add('hidden');
  state.modal = 'deployment';
  refs.deployment.classList.remove('hidden');
  renderDeployment();
}

function handleLedgerClick(event) {
  const card = event.target.closest('[data-world]');
  if (!card || card.disabled) return;
  const id = card.dataset.world;
  if (!WORLDS[id] || !isWorldUnlocked(id)) return;
  state.profile.ledger.selected = id;
  saveProfile();
  audio.click();
  renderLedger();
}

function renderCampaign() {
  const completed = state.profile.campaign.completed;
  let selected = getCampaignMission(state.dossierMissionId);
  if (!selected || !campaignUnlocked(selected.id, completed)) {
    selected = nextCampaignMission(completed) || CAMPAIGN.missions[CAMPAIGN.missions.length - 1];
  }
  state.dossierMissionId = selected.id;
  refs.campaignFiled.textContent = `${completed.length} / ${CAMPAIGN.missions.length}`;
  refs.campaignOverview.innerHTML = `<div class="campaign-overview-copy"><span class="eyebrow">CAMPAIGN ${esc(CAMPAIGN.order)} // ${esc(CAMPAIGN.title)}</span>
    <strong>${esc(CAMPAIGN.premise)}</strong><small>${esc(CAMPAIGN.question)}</small></div>
    <img class="campaign-key-art" src="${esc(assetUrl(CAMPAIGN_ART.fallowCrownKeyArt))}" alt="">`;
  const missionIcons = { 'quiet-seed': 'iconQuietSeed', 'foundry-choir': 'iconFoundryChoir', 'ripe-chimney': 'iconRipeChimney', 'fallow-crown': 'iconFallowCrown' };
  refs.campaignMissionList.innerHTML = CAMPAIGN.missions.map((mission, index) => {
    const done = completed.includes(mission.id);
    const unlocked = campaignUnlocked(mission.id, completed);
    const stateLabel = done ? 'COMPLETE' : unlocked ? 'READY' : 'LOCKED';
    return `<button type="button" class="campaign-mission-card${mission.id === selected.id ? ' is-selected' : ''}${done ? ' is-done' : ''}" data-campaign-mission="${mission.id}" ${unlocked ? '' : 'disabled'}>
      <span class="campaign-index">${String(index + 1).padStart(2, '0')}</span>
      <img class="campaign-mission-icon" src="${esc(assetUrl(CAMPAIGN_ART[missionIcons[mission.id]]))}" alt="">
      <span class="campaign-card-copy"><small>${esc(mission.code)}</small><strong>${esc(mission.title)}</strong><span>${esc(WORLDS[mission.worldId].name)}</span></span>
      <span class="campaign-card-state">${stateLabel}</span>
    </button>`;
  }).join('');
  const done = completed.includes(selected.id);
  const unlocked = campaignUnlocked(selected.id, completed);
  const difficulty = DIFFICULTIES.find((item) => item.id === selected.difficultyId) || DIFFICULTIES[1];
  const missionConditions = selected.modifiers.map((id) => MODIFIERS.find((item) => item.id === id)?.name).filter(Boolean);
  const buttonLabel = !unlocked ? 'LOCKED — COMPLETE PREVIOUS MISSION' : done ? 'REPLAY MISSION' : 'DEPLOY MISSION';
  refs.campaignMissionDetail.innerHTML = `<div class="campaign-detail-head"><span class="eyebrow">${esc(selected.code)} // ${esc(selected.title)}</span><span class="campaign-detail-state">${done ? 'COMPLETE' : unlocked ? 'READY' : 'LOCKED'}</span></div>
    <h3>${esc(selected.title)}</h3>
    <div class="campaign-meta"><span>${esc(WORLDS[selected.worldId].name)} // ${esc(difficulty.name)}</span><small>${missionConditions.length ? esc(missionConditions.join(' · ')) : 'NO CONDITIONS'}</small></div>
    <h4>BRIEFING</h4><p class="campaign-briefing">${esc(selected.briefing)}</p>
    <h4>OBJECTIVES</h4><ul class="campaign-objectives">${selected.objectives.map((objective) => `<li class="${done ? 'is-done' : ''}">${esc(objective)}</li>`).join('')}</ul>
    ${done ? `<p class="campaign-memo"><span>AFTER-ACTION MEMORANDUM</span>${esc(selected.victoryMemo)}</p>` : ''}
    <button type="button" class="btn btn-primary campaign-deploy" data-campaign-deploy="${selected.id}" ${unlocked ? '' : 'disabled'}><span>${buttonLabel}</span><b>${esc(selected.code)}</b></button>`;
  refs.campaignArchive.innerHTML = LORE_ENTRIES.map((entry) => `<article class="archive-entry"><strong>${esc(entry.title)}</strong><p>${esc(entry.text)}</p></article>`).join('');
}

function openCampaign() {
  if (state.started || state.modal !== 'deployment') return;
  state.modal = 'campaign';
  refs.deployment.classList.add('hidden');
  refs.campaign.classList.remove('hidden');
  state.dossierMissionId = nextCampaignMission(state.profile.campaign.completed)?.id || CAMPAIGN.missions[CAMPAIGN.missions.length - 1].id;
  audio.click();
  renderCampaign();
}

function closeCampaign() {
  refs.campaign.classList.add('hidden');
  state.modal = 'deployment';
  refs.deployment.classList.remove('hidden');
  renderDeployment();
}

function applyCampaignMission(mission) {
  if (!mission || !campaignUnlocked(mission.id, state.profile.campaign.completed)) return false;
  state.deployment.missionId = mission.missionId;
  state.deployment.difficultyId = mission.difficultyId;
  state.deployment.modifiers = [...mission.modifiers];
  state.deployment.worldId = mission.worldId;
  state.deployment.campaignMissionId = mission.id;
  return true;
}

function prepareCampaignMission(mission) {
  if (!applyCampaignMission(mission)) return;
  refs.campaign.classList.add('hidden');
  refs.deployment.classList.remove('hidden');
  state.modal = 'deployment';
  audio.click();
  renderDeployment();
}

function handleCampaignClick(event) {
  const missionButton = event.target.closest('[data-campaign-mission]');
  if (missionButton && !missionButton.disabled) {
    state.dossierMissionId = missionButton.dataset.campaignMission;
    audio.click();
    renderCampaign();
    return;
  }
  const deployButton = event.target.closest('[data-campaign-deploy]');
  if (deployButton && !deployButton.disabled) {
    const mission = getCampaignMission(deployButton.dataset.campaignDeploy);
    if (mission) prepareCampaignMission(mission);
  }
}

function showCampaignEnding() {
  refs.endingEyebrow.textContent = `CAMPAIGN ${CAMPAIGN.order} // ${CAMPAIGN.title} // ENDING`;
  refs.endingTitle.textContent = CAMPAIGN_ENDING.title;
  refs.endingArt.src = assetUrl(CAMPAIGN_ART.fallowCrownEndingArt);
  refs.endingCopy.innerHTML = CAMPAIGN_ENDING.paragraphs.map((paragraph) => `<p>${esc(paragraph)}</p>`).join('');
  refs.campaignEnding.classList.remove('hidden');
  state.modal = 'ending';
}

function closeCampaignEnding() {
  refs.campaignEnding.classList.add('hidden');
  state.modal = null;
}

function openCredits(returnTo = 'title') {
  state.creditsReturn = returnTo;
  state.modal = 'credits';
  if (returnTo === 'ending') refs.campaignEnding.classList.add('hidden');
  else refs.title.classList.add('hidden');
  refs.credits.classList.remove('hidden');
  audio.click();
}

function closeCredits() {
  refs.credits.classList.add('hidden');
  if (state.creditsReturn === 'ending') {
    refs.campaignEnding.classList.remove('hidden');
    state.modal = 'ending';
  } else {
    refs.title.classList.remove('hidden');
    state.modal = null;
  }
}

function handleDeploymentClick(event) {
  const campaignPick = event.target.closest('[data-deployment-campaign]');
  if (campaignPick && !campaignPick.disabled) {
    const mission = getCampaignMission(campaignPick.dataset.deploymentCampaign);
    if (mission && applyCampaignMission(mission)) { audio.click(); renderDeployment(); }
    return;
  }
  const difficulty = event.target.closest('[data-difficulty]');
  if (difficulty && !difficulty.disabled) { state.deployment.difficultyId = difficulty.dataset.difficulty; audio.click(); renderDeployment(); return; }
  const modifier = event.target.closest('[data-modifier]');
  if (modifier && !modifier.disabled) {
    const id = modifier.dataset.modifier;
    const index = state.deployment.modifiers.indexOf(id);
    if (index >= 0) state.deployment.modifiers.splice(index, 1);
    else if (state.deployment.modifiers.length < 2) state.deployment.modifiers.push(id);
    audio.click(); renderDeployment(); return;
  }
  const strat = event.target.closest('[data-loadout-strat]');
  if (strat && !strat.disabled) {
    const id = strat.dataset.loadoutStrat;
    const index = state.deployment.stratagemIds.indexOf(id);
    if (index >= 0) state.deployment.stratagemIds.splice(index, 1);
    else if (state.deployment.stratagemIds.length < STRATAGEM_SLOT_LIMIT) state.deployment.stratagemIds.push(id);
    audio.click(); renderDeployment(); return;
  }
  const weapon = event.target.closest('[data-weapon]');
  if (weapon && !weapon.disabled) { state.deployment.weaponId = weapon.dataset.weapon; state.profile.weaponId = state.deployment.weaponId; saveProfile(); audio.click(); renderDeployment(); return; }
  const perk = event.target.closest('[data-perk]');
  if (perk && !perk.disabled) { state.deployment.perkId = perk.dataset.perk; audio.click(); renderDeployment(); }
}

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
        if (event.id === 'extraction' && event.reason === 'objectives') refuse('EXTRACTION LOCKED — clear all primary objectives.');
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
      case 'turretDeployed':
        pushAlert('Sentinel Turret deployed — it will acquire Brood inside 520 px.', 'good');
        toast('SENTINEL TURRET online. Cover its flanks.');
        break;
      case 'turretExpired':
        pushAlert('Sentinel Turret spent. Call another when it is ready.', 'info');
        break;
      case 'weaponSwitched': {
        const def = WEAPON_DEFS[event.weapon];
        const line = event.weapon === 'ripper'
          ? 'MK-2 RIPPER — seven-pellet close-range shredder. Expect gore.'
          : event.weapon === 'grinder'
            ? 'M-90 GRINDER — heavy rotary cannon. Hold the trigger.'
            : event.weapon === 'longspur'
              ? 'L-7 LONGSPUR — precision marksman rifle. One shot per trigger pull.'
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
        if (event.enemyType === 'burrower') pushAlert('Burrower neutralized.', 'good');
        break;
      case 'burrowerTelegraph':
        pushAlert('BURROWER — get off the warning ring!', 'warn');
        break;
      case 'burrowerErupt':
        pushAlert(event.hit ? 'Burrower erupted under Vanguard-01.' : 'Burrower erupted empty ground. Return fire while it is exposed.', event.hit ? 'warn' : 'info');
        break;
      case 'poiFound': {
        const line = event.kind === 'survey'
          ? `${event.name} complete — bonus salvage logged.`
          : event.kind === 'cache'
            ? `${event.name} opened — +1 stim and reserve top-up.`
            : `${event.name} destroyed — two samples scattered.`;
        pushAlert(line, 'good');
        break;
      }
      case 'sampleCollected':
        pushAlert(`Rare sample recovered — ${event.count} total.`, 'good');
        break;
      case 'spireDestroyed':
        pushAlert(`${event.name} destroyed — ${event.remaining} ${objectiveWord(state.game.mission.objectiveUnit, event.remaining)} to go.`, 'good');
        announce('BROOD STRUCTURE DOWN', `${event.name.toUpperCase()} DESTROYED`, event.remaining > 0 ? `${event.remaining} ${objectiveWord(state.game.mission.objectiveUnit, event.remaining)} left. The swarm is agitated.` : 'All primary objectives complete. Extraction protocol is now available.', 'lime', 3300);
        break;
      case 'cacheCollected':
        pushAlert(`${event.name} secured — ${event.remaining} left.`, 'good');
        announce('CACHE SECURED', `${event.name.toUpperCase()} RECOVERED`, event.remaining > 0 ? `${event.remaining} ${objectiveWord(state.game.mission.objectiveUnit, event.remaining)} still out there.` : 'All data caches recovered. Extraction protocol is now available.', 'lime', 3300);
        break;
      case 'uplinkActivated':
        pushAlert(`${event.name} online — ${event.remaining} left.`, 'good');
        announce('UPLINK ONLINE', `${event.name.toUpperCase()} TRANSMITTING`, event.remaining > 0 ? `${event.remaining} ${objectiveWord(state.game.mission.objectiveUnit, event.remaining)} left. Hold the next ring.` : 'All relay beacons online. Extraction protocol is now available.', 'lime', 3300);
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
      case 'draftMessage':
        pushAlert(event.text, 'info');
        break;
      case 'objectiveComplete':
        if (state.game?.draftId) pushAlert(`Level draft objective complete — ${event.objectiveId}.`, 'good');
        break;
      case 'rewardGranted':
        if (state.game?.draftId) pushAlert(`Draft reward — +${event.amount} ${event.rewardType}.`, 'good');
        break;
      case 'draftWave':
        if (state.game?.draftId && event.count > 0) pushAlert(`Level draft wave — ${event.count} hostile(s) spawned.`, 'warn');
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
  const didWin = result === 'victory';
  const campaignMission = state.campaignRun || null;
  const reportTitle = g.draft ? g.draft.title : campaignMission ? campaignMission.title : g.mission.name;
  const campaignWasComplete = isCampaignComplete(state.profile.campaign.completed);
  let campaignJustCompleted = false;
  const beforeRank = rankState(state.profile.xp);
  const conditions = g.modifierIds.map((id) => MODIFIERS.find((m) => m.id === id)?.name).filter(Boolean);
  const baseXp = didWin ? g.mission.xpBase : Math.round(g.mission.xpBase * 0.3);
  const xpGain = Math.round(baseXp * g.difficulty.xpMult * (1 + 0.15 * g.modifierIds.length)) + (didWin ? g.stats.samples * 5 + g.stats.poisFound * 10 : 0);
  const reqGain = Math.round((didWin ? 30 + g.mission.xpBase * 0.25 : 5) * g.difficulty.xpMult * (1 + 0.15 * g.modifierIds.length)) + (didWin ? g.stats.poisFound * 10 : 0);
  state.profile.xp += xpGain;
  state.profile.requisition += reqGain;
  if (didWin) state.profile.sampleBank += g.stats.samples;
  if (didWin && g.draftId) {
    state.profile.xp += g.stats.xpBonus || 0;
    state.profile.requisition += g.stats.requisitionBonus || 0;
  }
  let meritGain = 0;
  if (didWin) {
    meritGain = 1 + Math.floor((g.difficulty.tier - 1) / 2);
    state.profile.merit += meritGain;
  }
  const world = WORLDS[g.worldId] || WORLDS.kestrel;
  let liberation = state.profile.ledger.liberation[world.id] || 0;
  let ledgerGain = 0, ledgerBonus = 0, unlockedNext = null;
  if (didWin && liberation < 100) {
    const beforeLiberation = liberation;
    ledgerGain = Math.min(100 - liberation, 15 + g.difficulty.tier * 5 + g.modifierIds.length * 5);
    liberation += ledgerGain;
    state.profile.ledger.liberation[world.id] = liberation;
    if (beforeLiberation < 100 && liberation >= 100) {
      ledgerBonus = 60;
      state.profile.requisition += ledgerBonus;
      const next = WORLD_ORDER[WORLD_ORDER.indexOf(world.id) + 1];
      if (next) { state.profile.ledger.selected = next; state.deployment.worldId = next; unlockedNext = WORLDS[next].name; }
    }
  } else if (ledgerGain === 0 && liberation >= 100 && didWin) {
    ledgerGain = 0;
  }
  const directiveDef = ensureDirective(state.profile);
  let directiveBonus = 0;
  if (didWin && !state.profile.directive.claimed) {
    let contribution = 0;
    if (directiveDef.metric === 'missions') contribution = 1;
    else if (directiveDef.metric === 'samples') contribution = g.stats.samples;
    else if (directiveDef.metric === 'kills') contribution = g.stats.kills;
    else if (directiveDef.metric === 'liberation') contribution = ledgerGain;
    else if (directiveDef.metric === 'veteranMissions') contribution = g.difficulty.tier >= 3 ? 1 : 0;
    state.profile.directive.progress += contribution;
    if (state.profile.directive.progress >= directiveDef.target) {
      state.profile.directive.claimed = true;
      state.profile.xp += directiveDef.rewardXp;
      state.profile.requisition += directiveDef.rewardReq;
      directiveBonus = directiveDef.rewardReq;
      state.profile.merit += 2;
      meritGain += 2;
    }
  }
  state.profile.battleLog.unshift({
    t: new Date().toISOString(),
    text: `${didWin ? 'Extraction' : 'Signal lost'} — ${world.name} // ${reportTitle} // ${g.difficulty.name}`,
  });
  state.profile.battleLog = state.profile.battleLog.slice(0, 12);
  ensureExchange(state.profile);
  if (didWin && campaignMission) {
    if (!state.profile.campaign.completed.includes(campaignMission.id)) state.profile.campaign.completed.push(campaignMission.id);
    campaignJustCompleted = !campaignWasComplete && isCampaignComplete(state.profile.campaign.completed);
    if (isCampaignComplete(state.profile.campaign.completed) && !state.profile.unlockedWeapons.includes('warden')) state.profile.unlockedWeapons.push('warden');
  }
  state.profile.runs += 1;
  if (didWin) state.profile.wins += 1;
  saveProfile();
  const afterRank = rankState(state.profile.xp);
  g.shake = 0;
  state.keys.clear();
  state.firingHeld = false;
  audio.stinger(result);
  if (didWin) {
    refs.end.dataset.result = 'victory';
    refs.endEyebrow.textContent = `AFTER-ACTION REPORT // ${reportTitle}`;
    refs.endTitle.textContent = 'EXTRACTION COMPLETE';
    refs.endSubtitle.textContent = 'The dropship has you. Sector 7G is quiet — for now.';
  } else {
    refs.end.dataset.result = 'defeat';
    refs.endEyebrow.textContent = 'AFTER-ACTION REPORT // VANGUARD-01 LOST';
    refs.endTitle.textContent = 'SIGNAL LOST';
    refs.endSubtitle.textContent = 'Vanguard-01 fell before the dropship could reach Sector 7G. The Brood remains.';
  }
  const s = g.stats;
  refs.endMeta.textContent = `${world.name} // ${g.world.mapName} // ${campaignMission ? campaignMission.title : g.mission.name} // ${g.difficulty.name}${conditions.length ? ` // ${conditions.join(' · ')}` : ' // NO CONDITIONS'} // POIs ${s.poisFound}`;
  refs.statTime.textContent = formatTime(g.time);
  refs.statSpires.textContent = `${s.spiresDestroyed} / ${g.spires.length}`;
  refs.statKills.textContent = String(s.kills);
  refs.statAccuracy.textContent = s.shotsFired ? `${Math.round((s.shotsHit / s.shotsFired) * 100)}%` : '0%';
  refs.statSamples.textContent = String(s.samples);
  refs.statDamage.textContent = String(Math.round(s.damageTaken));
  const rankBanner = afterRank.rank.level > beforeRank.rank.level ? ' // RANK UP' : '';
  const nextLine = afterRank.next
    ? `${afterRank.next.minXp - state.profile.xp} XP to ${afterRank.next.title}`
    : 'Maximum rank achieved — the Corps salutes you.';
  const ledgerLine = `${world.name} LEDGER ${liberation}%${ledgerGain ? ` (+${ledgerGain}%)` : ''}${ledgerBonus ? ` · LIBERATED +${ledgerBonus} REQUISITION` : ''}${unlockedNext ? ` · NEXT FRONT ${unlockedNext}` : ''}${didWin ? ` · SAMPLES +${g.stats.samples} BANKED · MERIT +${meritGain}` : ''}`;
  const directiveLine = `${directiveDef.title} ${Math.min(directiveDef.target, state.profile.directive.progress)}/${directiveDef.target}${directiveBonus ? ` · DIRECTIVE COMPLETE +${directiveDef.rewardXp} XP / +${directiveBonus} REQ` : ''}`;
  refs.endProgress.innerHTML = `<div class="end-progress-head"><strong>${esc(afterRank.rank.title)} // LEVEL ${afterRank.rank.level}</strong><span>${didWin ? 'VANGUARD XP' : 'SURVIVAL XP'} +${xpGain}${directiveBonus ? ` (+${directiveDef.rewardXp})` : ''}${rankBanner} · REQUISITION +${reqGain}${directiveBonus ? ` (+${directiveBonus})` : ''}</span></div><div class="rank-bar"><i style="width:${Math.round(afterRank.progress * 100)}%"></i></div><small>${nextLine} · ${esc(ledgerLine)} · ${esc(directiveLine)}</small>`;
  refs.endMemo.hidden = !campaignMission;
  refs.endMemo.textContent = campaignMission ? (didWin ? campaignMission.victoryMemo : 'The entry remains open.') : '';
  clearTimeout(state.endTimer);
  state.endTimer = setTimeout(() => {
    if (state.started && state.game?.status === 'ended') {
      refs.end.classList.remove('hidden');
      if (campaignJustCompleted) setTimeout(() => { if (state.started && state.game?.status === 'ended' && state.endShown) showCampaignEnding(); }, 450);
    }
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
  for (let i = 0; i < refs.pips.length; i++) {
    if (g.draft) refs.pips[i].classList.toggle('dead', !g.draftObjectives[i] || g.draftObjectives[i].done);
    else refs.pips[i].classList.toggle('dead', !g.spires[i].alive);
  }
  const left = g.getRemainingSpires().length;
  const missionKey = g.draft ? `draft:${g.draftId}` : g.mission.id;
  if (state._missionKicker !== missionKey) { state._missionKicker = missionKey; refs.objectiveKicker.textContent = g.draft ? g.draft.title : (state.campaignRun?.title || g.mission.name); }
  const activeUplink = g.mission.id === 'uplink' && left > 0 ? g.spires.find((s) => s.alive && s.engaged) : null;
  if (g.draft) {
    const active = g.draftObjectives.find((o) => !o.done && !(o.type === 'reach' && o.target === 'extraction'));
    if (active?.type === 'hold') {
      const zone = g.draftZones.find((z) => z.id === active.target);
      refs.objectiveText.textContent = `HOLD ${zone?.label?.toUpperCase() || active.target.toUpperCase()} — ${Math.floor(active.progress)}/${active.count}s`;
    } else if (active?.type === 'escort') {
      const zone = g.draftZones.find((z) => z.id === active.target);
      refs.objectiveText.textContent = `ESCORT ${zone?.label?.toUpperCase() || active.target.toUpperCase()} — ${Math.floor(active.progress)}/${active.count}s`;
    } else if (active?.type === 'survive') refs.objectiveText.textContent = `SURVIVE ORBITAL STATIC — ${Math.floor(active.progress)}/${active.count}s`;
    else if (active?.type === 'destroy') refs.objectiveText.textContent = `DESTROY ${String(active.target || 'TARGET').toUpperCase()} — ${Math.floor(active.progress)}/${active.count}`;
    else if (active?.type === 'collect') refs.objectiveText.textContent = `COLLECT ${String(active.target || 'SAMPLES').toUpperCase()} — ${Math.floor(active.progress)}/${active.count}`;
    else if (!ex.called) refs.objectiveText.textContent = ex.available ? 'EXTRACTION READY — CALL IT' : 'CLEAR REQUIRED OBJECTIVES';
    else refs.objectiveText.textContent = !ex.dropshipArrived ? `DROPSHIP IN ${Math.ceil(ex.timer)}s` : 'BOARD DROPSHIP';
  } else {
    refs.objectiveText.textContent = left > 0
      ? activeUplink ? `${activeUplink.short} — HOLD ${Math.floor((activeUplink.progress || 0) * 100)}%` : `${left} ${objectiveWord(g.mission.objectiveUnit, left).toUpperCase()} REMAIN`
      : !ex.called ? 'EXTRACTION READY — CALL IT' : !ex.dropshipArrived ? `DROPSHIP IN ${Math.ceil(ex.timer)}s` : 'BOARD DROPSHIP';
  }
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
  const cards = STRATAGEMS.filter((strat) => strat.id === 'extraction' || g.stratagemLoadout.includes(strat.id)).map((strat) => {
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
function startMatch({ silent = false, sandbox = false } = {}) {
  if (!silent) { audio.init(); audio.click(); }
  const dep = state.deployment;
  let campaignMission = null;
  if (!sandbox) {
    campaignMission = dep.campaignMissionId ? getCampaignMission(dep.campaignMissionId) : null;
    if (!campaignMission || !campaignUnlocked(campaignMission.id, state.profile.campaign.completed)) {
      campaignMission = nextCampaignMission(state.profile.campaign.completed) || CAMPAIGN.missions[CAMPAIGN.missions.length - 1];
    }
    dep.campaignMissionId = campaignMission.id;
    dep.missionId = campaignMission.missionId;
    dep.difficultyId = campaignMission.difficultyId;
    dep.modifiers = [...campaignMission.modifiers];
    dep.worldId = campaignMission.worldId;
  }
  if (!MISSIONS.some((m) => m.id === dep.missionId)) dep.missionId = 'purge';
  if (!DIFFICULTIES.some((d) => d.id === dep.difficultyId)) dep.difficultyId = 'standard';
  if (!WORLDS[dep.worldId]) dep.worldId = 'kestrel';
  if (!WEAPON_DEFS[dep.weaponId] || !state.profile.unlockedWeapons.includes(dep.weaponId)) dep.weaponId = 'rifle';
  if ((PERKS[dep.perkId]?.minRank || 1) > rankState().rank.level) dep.perkId = 'standard';
  if (!ARMORS[dep.armorId] || !state.profile.unlockedArmor.includes(dep.armorId)) dep.armorId = 'vanguard';
  if (!ATTACHMENTS[dep.attachmentId] || !state.profile.unlockedAttachments.includes(dep.attachmentId)) dep.attachmentId = 'none';
  if (!Array.isArray(dep.stratagemIds)) dep.stratagemIds = ['orbital', 'resupply'];
  dep.stratagemIds = [...new Set(dep.stratagemIds.filter((id) => LOADOUT_STRATAGEMS.includes(id)))].slice(0, STRATAGEM_SLOT_LIMIT);
  if (!dep.stratagemIds.length) dep.stratagemIds = ['orbital', 'resupply'];
  dep.modifiers = dep.modifiers.filter((id) => MODIFIERS.some((m) => m.id === id)).slice(0, 2);
  state.profile.armorId = dep.armorId;
  saveProfile();
  state.campaignRun = campaignMission;
  let seed = Date.now() & 0x7fffffff;
  if (params.has('seed')) seed = Number(params.get('seed')) || seed;
  const game = new Game({
    seed, missionId: dep.missionId, difficultyId: dep.difficultyId,
    modifiers: [...dep.modifiers], perkId: dep.perkId, weaponId: dep.weaponId, armorId: dep.armorId, worldId: dep.worldId, stratagemIds: [...dep.stratagemIds],
    attachmentId: dep.attachmentId, moduleIds: [...state.profile.modules], weaponIds: [...state.profile.unlockedWeapons],
    testerMode: Boolean(state.profile.testerMode), draftId: sandbox ? dep.draftId || null : null,
  });
  state.game = game;
  state.game.campaignMissionId = campaignMission ? campaignMission.id : null;
  state.started = true; state.paused = false; state.modal = null; state.endShown = false;
  state.keys.clear(); state.firingHeld = false;
  state._ammoKey = null; state._stratKey = null; state._dryWarn = 0;
  state._weaponShown = null;
  state._missionKicker = null;
  const pipsEl = $('#spire-pips');
  pipsEl.innerHTML = game.spires.map(() => '<i></i>').join('');
  refs.pips = [...pipsEl.querySelectorAll('i')];
  clearTimeout(state.endTimer);
  state.renderer.setGame(game);
  state.renderer.setMouse(state.mouse.sx, state.mouse.sy, false);
  state.mouse.inside = false;
  refs.title.classList.add('hidden');
  refs.deployment.classList.add('hidden');
  refs.armory.classList.add('hidden');
  refs.ledger.classList.add('hidden');
  refs.manual.classList.add('hidden');
  refs.pause.classList.add('hidden');
  refs.end.classList.add('hidden');
  refs.campaign.classList.add('hidden');
  refs.campaignEnding.classList.add('hidden');
  refs.credits.classList.add('hidden');
  refs.testerScreen.classList.add('hidden');
  refs.alerts.innerHTML = '';
  refs.announcement.classList.remove('show');
  refs.extractBanner.className = 'hidden';
  refs.app.dataset.mode = 'playing';
  state.hudClock = 0;
  updateHud();
  const conditionNames = game.modifierIds.map((id) => MODIFIERS.find((m) => m.id === id)?.name).filter(Boolean);
  if (game.draft) {
    const goal = game.draftObjectives.map((o) => o.type === 'hold' ? `hold ${o.target}` : o.type === 'escort' ? `escort ${o.target}` : o.type === 'survive' ? `survive ${o.count}s` : o.type === 'reach' ? 'extract' : o.type).join(' → ');
    announce('FIELD DRAFT', game.draft.title, `${goal} // ${game.world.mapName}.${conditionNames.length ? ` Conditions: ${conditionNames.join(' · ')}.` : ''} Watch the arrow codes.`, 'info', 4800);
  } else if (campaignMission) {
    announce('VANGUARD OPS', campaignMission.title, `${campaignMission.briefing} // ${game.world.mapName}.${conditionNames.length ? ` Conditions: ${conditionNames.join(' · ')}.` : ''} Watch the arrow codes.`, 'info', 4800);
  } else {
    announce('VANGUARD OPS', game.mission.name, `${game.mission.brief} // ${game.world.mapName}.${conditionNames.length ? ` Conditions: ${conditionNames.join(' · ')}.` : ''} Watch the arrow codes.`, 'info', 4800);
  }
  pushAlert(`Vanguard-01 deployed — ${WORLDS[game.worldId].name} // ${game.world.mapName} // ${game.draft ? game.draft.title : campaignMission ? campaignMission.title : game.mission.name}. Weapons free.`, 'info');
  if (game.draft) pushAlert(`Level draft loaded — ${game.draft.title} // ${game.dynamicObjects.length} dynamic object(s), ${game.draftTriggers.length} trigger(s), ${game.draftObjectives.length} objective(s).`, 'info');
  if (!silent) refs.canvas.focus({ preventScroll: true });
}

function returnToTitle() {
  if (state.campaignRun && state.profile.campaign.completed.includes(state.campaignRun.id)) {
    const nextMission = nextCampaignMission(state.profile.campaign.completed);
    if (nextMission) state.deployment.campaignMissionId = nextMission.id;
  }
  state.started = false; state.paused = false; state.modal = null; state.endShown = false;
  state.keys.clear(); state.firingHeld = false;
  clearTimeout(state.endTimer);
  refs.alerts.innerHTML = '';
  refs.announcement.classList.remove('show');
  refs.extractBanner.className = 'hidden';
  refs.pause.classList.add('hidden'); refs.manual.classList.add('hidden'); refs.end.classList.add('hidden');
  refs.campaign.classList.add('hidden'); refs.campaignEnding.classList.add('hidden'); refs.credits.classList.add('hidden');
  refs.deployment.classList.add('hidden');
  refs.armory.classList.add('hidden');
  refs.ledger.classList.add('hidden');
  refs.testerScreen.classList.add('hidden');
  refs.title.classList.remove('hidden');
  refs.app.dataset.mode = 'title';
  state.campaignRun = null;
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
  if (state.modal === 'deployment') {
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDeployment(); }
    else if (e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); state.modal = null; startMatch(); }
    return;
  }
  if (state.modal === 'armory') {
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); closeArmory(); }
    return;
  }
  if (state.modal === 'ledger') {
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); closeLedger(); }
    return;
  }
  if (state.modal === 'campaign') {
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); closeCampaign(); }
    return;
  }
  if (state.modal === 'tester') {
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); closeTesterSandbox(); }
    return;
  }
  if (state.modal === 'credits') {
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); closeCredits(); }
    return;
  }
  if (state.modal === 'ending') {
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); closeCampaignEnding(); }
    return;
  }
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
    if (e.code === 'Enter' && !refs.title.classList.contains('hidden')) { e.preventDefault(); openDeployment(); }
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
  const weaponSlot = e.code.startsWith('Digit') ? Number(e.code.slice(5)) - 1 : -1;
  const weaponKeyId = weaponSlot >= 0 ? state.game.weaponOrder?.[weaponSlot] : null;
  if (weaponKeyId && !e.repeat) {
    e.preventDefault(); e.stopPropagation();
    state.game.switchWeapon(weaponKeyId);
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
  $('#btn-start').addEventListener('click', openDeployment);
  refs.deployment.addEventListener('click', handleDeploymentClick);
  refs.armory.addEventListener('click', handleArmoryClick);
  refs.ledger.addEventListener('click', handleLedgerClick);
  $('#btn-armory').addEventListener('click', openArmory);
  $('#btn-close-armory').addEventListener('click', closeArmory);
  $('#btn-ledger').addEventListener('click', openLedger);
  $('#btn-close-ledger').addEventListener('click', closeLedger);
  $('#btn-campaign').addEventListener('click', openCampaign);
  $('#btn-close-campaign').addEventListener('click', closeCampaign);
  refs.campaign.addEventListener('click', handleCampaignClick);
  $('#btn-credits-title').addEventListener('click', () => openCredits('title'));
  $('#btn-tester-title').addEventListener('click', () => setTesterMode(!state.profile.testerMode));
  $('#btn-tester-sandbox').addEventListener('click', openTesterSandbox);
  $('#btn-close-tester').addEventListener('click', closeTesterSandbox);
  $('#btn-tester-deploy').addEventListener('click', startTesterSandbox);
  $('#btn-field-drafts').addEventListener('click', openFieldDrafts);
  $('#btn-close-drafts').addEventListener('click', closeFieldDrafts);
  $('#drafts-list').addEventListener('click', handleFieldDraftsClick);
  refs.testerScreen.addEventListener('click', handleTesterClick);
  $('#btn-close-credits').addEventListener('click', closeCredits);
  $('#btn-ending-credits').addEventListener('click', () => openCredits('ending'));
  $('#btn-ending-continue').addEventListener('click', closeCampaignEnding);
  $('#btn-close-deployment').addEventListener('click', closeDeployment);
  $('#btn-deploy').addEventListener('click', () => {
    refs.deployment.classList.add('hidden'); state.modal = null; startMatch();
  });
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

function applyDisplaySettings() {
  const settings = state.profile.settings || { quality: 'high', screenShake: true };
  if (state.renderer) {
    state.renderer.setQuality(settings.quality);
    state.renderer.screenShakeEnabled = settings.screenShake !== false;
  }
  document.querySelectorAll('.quality-select').forEach((select) => { select.value = settings.quality; });
  document.querySelectorAll('.shake-toggle').forEach((input) => { input.checked = settings.screenShake !== false; });
}

function wireDisplaySettings() {
  document.querySelectorAll('.quality-select').forEach((select) => {
    select.addEventListener('change', () => {
      state.profile.settings = { ...(state.profile.settings || {}), quality: select.value };
      saveProfile(); applyDisplaySettings(); audio.click();
    });
  });
  document.querySelectorAll('.shake-toggle').forEach((input) => {
    input.addEventListener('change', () => {
      state.profile.settings = { ...(state.profile.settings || {}), screenShake: Boolean(input.checked) };
      saveProfile(); applyDisplaySettings(); audio.click();
    });
  });
  applyDisplaySettings();
}

function syncLanguageSelects() {
  const language = getLanguage();
  document.querySelectorAll('.language-select').forEach((select) => { select.value = language; });
}

function changeLanguage(language) {
  if (!LANGUAGES.some((item) => item.id === language)) return;
  setLanguage(language);
  syncLanguageSelects();
  document.title = t('ORBITAL PURGE — Hive Protocol');
  if (state.game) updateHud();
}

function wireLanguage() {
  syncLanguageSelects();
  document.querySelectorAll('.language-select').forEach((select) => {
    select.addEventListener('change', () => {
      changeLanguage(select.value);
      audio.click();
    });
  });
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
  initI18n();
  wireLanguage();
  state.profile = loadProfile();
  ensureDirective(state.profile);
  ensureExchange(state.profile);
  updateTesterUi();
  state.deployment.weaponId = state.profile.weaponId || 'rifle';
  state.deployment.armorId = state.profile.armorId || 'vanguard';
  state.deployment.worldId = state.profile.ledger.selected || 'kestrel';
  hydrateAssetImages();
  wireUi(); wireInput();
  const assets = await loadArt();
  const seed = params.has('seed') ? Number(params.get('seed')) || 1 : 1;
  const initialGame = new Game({ seed });
  state.game = initialGame;
  state.renderer = new Renderer(refs.canvas, refs.minimap, initialGame, assets);
  wireDisplaySettings();
  state.renderer.setMouse(0, 0, false);
  window.addEventListener('pointermove', onWindowPointerMove);
  updateHud();
  window.__ORBITAL_PURGE__ = {
    state, assets, audio, startMatch, advanceSimulation, openDeployment, renderDeployment, setLanguage: changeLanguage,
    openCampaign, renderCampaign, showCampaignEnding, openCredits, closeCredits, CAMPAIGN,
    setTesterMode, openTesterSandbox, renderTester, startTesterSandbox,
  };
  // Ember's player assigns a generic browser title after scripts mount.
  for (const delay of [0, 220, 850]) setTimeout(() => { document.title = t('ORBITAL PURGE — Hive Protocol'); }, delay);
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
