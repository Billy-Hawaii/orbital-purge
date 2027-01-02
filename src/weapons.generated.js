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
  },
  "rimecaster": {
    "name": "C-6 RIMECASTER",
    "short": "RIMECASTER",
    "loadoutLabel": "C-6 RIMECASTER",
    "icon": "upgrade/weapons/rimecaster.png",
    "hudState": "CRYO",
    "role": "Close-range frost scatter: three slowing cryo shards per shot; briefly freezes enemy movement and attack cadence.",
    "magSize": 24,
    "reserveMax": 144,
    "damage": 11,
    "fireDelay": 0.34,
    "reloadTime": 1.45,
    "bulletSpeed": 980,
    "bulletLife": 0.44,
    "bulletRadius": 2.8,
    "pellets": 3,
    "spread": 0.11,
    "gore": 1,
    "knockback": 10,
    "muzzle": 0.05,
    "shake": 1.6,
    "frostDuration": 1.1,
    "frostFactor": 0.52,
    "vfx": "smoke-puff"
  },
  "anchor": {
    "name": "M-0 ANCHOR",
    "short": "ANCHOR",
    "loadoutLabel": "M-0 ANCHOR",
    "icon": "upgrade/weapons/anchor.png",
    "hudState": "GRAVITY",
    "role": "Slow gravity orb: drags nearby enemies inward along its flight path before a wide implosion.",
    "magSize": 3,
    "reserveMax": 15,
    "damage": 35,
    "fireDelay": 1.35,
    "reloadTime": 2.5,
    "bulletSpeed": 520,
    "bulletLife": 1.1,
    "bulletRadius": 7,
    "pellets": 1,
    "spread": 0.01,
    "gore": 2,
    "knockback": 60,
    "muzzle": 0.12,
    "shake": 4,
    "semi": true,
    "splashDamage": 45,
    "splashRadius": 115,
    "gravityPull": 180,
    "gravityRadius": 150,
    "vfx": "ember-burst"
  }
});
export const UPGRADE_WEAPON_ORDER = Object.freeze(["arcloom","railspike","rimecaster","anchor"]);
export const UPGRADE_WEAPON_ACQUISITION = Object.freeze({
  "arcloom": {
    "type": "requisition",
    "costReq": 180
  },
  "railspike": {
    "type": "mixed",
    "costReq": 160,
    "costSamples": 5
  },
  "rimecaster": {
    "type": "requisition",
    "costReq": 200
  },
  "anchor": {
    "type": "mixed",
    "costReq": 220,
    "costSamples": 8
  }
});
