// ORBITAL PURGE — FALLOW CROWN, a four-mission modest campaign.
// Source: docs/CAMPAIGN_STORYLINES.md (THE LONG LEDGER, Campaign I).
// Mission play uses existing simulation loops; this module only carries the
// narrative layer, campaign-specific briefings/objectives and ending copy.

export const CAMPAIGN_ORDER = ['fallow-crown'];

export const CAMPAIGN = {
  id: 'fallow-crown', order: 'I', title: 'FALLOW CROWN',
  premise: 'Every cleared field was growing something older.',
  question: 'What is the Brood actually doing?',
  missions: [
    {
      id: 'quiet-seed', code: 'OP-I-1', title: 'QUIET SEED',
      worldId: 'kestrel', missionId: 'purge', difficultyId: 'standard', modifiers: [],
      briefing: 'Clear three Brood Spires above the bleeding seam. Do not read the miners\' names aloud.',
      objectives: [
        'Destroy 3 Brood Spires above the bleeding seam.',
        'Reach the landing ring and extract.',
      ],
      victoryMemo: 'Structures: zero. Spore release: atmospheric only. Recommendation: file under agricultural loss.',
    },
    {
      id: 'foundry-choir', code: 'OP-I-2', title: 'THE FOUNDRY CHOIR',
      worldId: 'anvil', missionId: 'uplink', difficultyId: 'standard', modifiers: ['jammer'],
      briefing: 'Hold the relay rings and record what the foundry bells are answering.',
      objectives: [
        'Hold 3 relay rings long enough for the uplink to complete.',
        'Survive the orbital static while the bells answer.',
        'Extract from Morrow\'s Anvil.',
      ],
      victoryMemo: 'Pulse rate: rhythmic. Foundry response: affirmative. Source: below the known shift.',
    },
    {
      id: 'ripe-chimney', code: 'OP-I-3', title: 'RIPE CHIMNEY',
      worldId: 'cinder', missionId: 'recovery', difficultyId: 'veteran', modifiers: ['sporeFog'],
      briefing: 'Recover four spore-valve cores from the caldera before the chimney opens.',
      objectives: [
        'Recover 4 spore-valve data caches around the caldera.',
        'Extract before the chimney opens.',
      ],
      victoryMemo: 'Valve cores secured. The caldera is breathing. It is not the weather.',
    },
    {
      id: 'fallow-crown', code: 'OP-I-4', title: 'FALLOW CROWN',
      worldId: 'cinder', missionId: 'hatch', difficultyId: 'veteran', modifiers: ['frenzy'],
      briefing: 'The Crown is opening. Burn all four root-nests before the spore plume launches.',
      objectives: [
        'Burn 4 root-nests feeding the Crown.',
        'Survive the final surge.',
        'Extract from Cinder Reach.',
      ],
      victoryMemo: 'The Crown is down. One spore plume escaped the atmosphere. Projected drift: Tallow Gate.',
    },
  ],
};

export const CAMPAIGN_ENDING = {
  title: 'THE LEDGER REMAINS OPEN',
  paragraphs: [
    'The Crown is ash. The chimney is dark. For one clean minute, Cinder Reach is only a place.',
    'Then the dust settles into a single line pointing toward Tallow Gate. Spores carry memory. The Brood is not dying; it is filing what it has learned.',
    'High Command stamps the operation COMPLETE. Your after-action report says the sector is fallow. No one mentions the plume. No one mentions the names.',
    'The Ledger has no column for what comes next.',
  ],
};

export const LORE_ENTRIES = [
  { id: 'ledger-compact', title: 'THE LEDGER COMPACT',
    text: 'An administrative empire where worlds, soldiers and debts are ledger entries. Its Vanguard closes discrepancies.' },
  { id: 'brood-archive', title: 'THE BROOD',
    text: 'A planetary spore archive. Spires store records; nests print responses; spores carry memory.' },
  { id: 'second-shift-lore', title: 'THE SECOND SHIFT',
    text: 'Uploaded bonded labour that built the Ledger. It filed a claim two hundred years in arrears.' },
  { id: 'unfiled-lore', title: 'THE UNFILED',
    text: 'Descendants and records of the erased First Draft survey. They survive in relays and in Brood spores.' },
  { id: 'registrar-lore', title: 'THE REGISTRAR',
    text: 'The Brood\'s deep archive, grown around the erased names. It believes it owns what it remembers.' },
];

export function getCampaignMission(id) {
  return CAMPAIGN.missions.find((mission) => mission.id === id) || null;
}

export function isCampaignMissionUnlocked(id, completed = []) {
  const index = CAMPAIGN.missions.findIndex((mission) => mission.id === id);
  return index >= 0 && (index === 0 || completed.includes(CAMPAIGN.missions[index - 1].id));
}

export function isCampaignComplete(completed = []) {
  return CAMPAIGN.missions.every((mission) => completed.includes(mission.id));
}

export function nextCampaignMission(completed = []) {
  return CAMPAIGN.missions.find((mission) => !completed.includes(mission.id)) || null;
}
