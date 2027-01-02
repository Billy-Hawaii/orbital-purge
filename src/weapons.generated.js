// AUTO-GENERATED from data/weapons.json by tools/build-content.mjs.
// Edit the JSON (or use the local editor); do not edit this generated file by hand.
export const UPGRADE_WEAPON_DEFS = Object.freeze({
  "arcloom": {
    "name": "Z-4 ARC LOOM",
    "short": "ARC LOOM",
    "loadoutLabel": "Z-4 ARC LOOM",
    "icon": "upgrade/weapons/arcloom.png",
    "hudState": "CHAIN",
    "role": "Chain-lightning crowd control: medium range, chained arcs, low knockback.",
    "magSize": 20,
    "reserveMax": 120,
    "damage": 22,
    "fireDelay": 0.24,
    "reloadTime": 1.55,
    "bulletSpeed": 1200,
    "bulletLife": 0.62,
    "bulletRadius": 4,
    "pellets": 1,
    "spread": 0.02,
    "gore": 1.2,
    "knockback": 8,
    "muzzle": 0.06,
    "shake": 1.5,
    "chainTargets": 3,
    "chainRadius": 170,
    "chainFalloff": 0.68,
    "vfx": "arc-slash"
  },
  "railspike": {
    "name": "KV-9 RAILSPIKE",
    "short": "RAILSPIKE",
    "loadoutLabel": "KV-9 RAILSPIKE",
    "icon": "upgrade/weapons/railspike.png",
    "hudState": "RAILGUN",
    "role": "Long-range semi-auto armor spike: high velocity, deep pierce, heavy knockback, slow reload.",
    "magSize": 5,
    "reserveMax": 25,
    "damage": 125,
    "fireDelay": 1.05,
    "reloadTime": 2.2,
    "bulletSpeed": 2200,
    "bulletLife": 0.75,
    "bulletRadius": 3.5,
    "pellets": 1,
    "spread": 0.005,
    "gore": 2.1,
    "knockback": 160,
    "muzzle": 0.14,
    "shake": 5.4,
    "semi": true,
    "pierce": 4,
    "vfx": "shrapnel-spark"
  }
});
export const UPGRADE_WEAPON_ORDER = Object.freeze(["arcloom","railspike"]);
export const UPGRADE_WEAPON_ACQUISITION = Object.freeze({
  "arcloom": {
    "type": "requisition",
    "costReq": 180
  },
  "railspike": {
    "type": "mixed",
    "costReq": 160,
    "costSamples": 5
  }
});
