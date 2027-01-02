// AUTO-GENERATED from data/levels/*.json by tools/build-content.mjs.
// Edit the JSON (or use the local editor); do not edit this generated file by hand.
export const LEVEL_DRAFTS = Object.freeze({
  "example-drill": {
    "schemaVersion": 1,
    "id": "example-drill",
    "title": "Arena Drill (draft)",
    "layout": "bleeding-seam",
    "status": "draft",
    "terrain": [
      {
        "kind": "highGround",
        "x": 1260,
        "y": 960,
        "w": 560,
        "h": 320
      },
      {
        "kind": "channel",
        "x": 1724,
        "y": 1020,
        "w": 96,
        "h": 420
      }
    ],
    "dynamicObjects": [
      {
        "id": "brazier-west",
        "kind": "burning-brazier",
        "art": "hazardGeyser",
        "size": 74,
        "x": 1712,
        "y": 2128,
        "state": "intact",
        "interactive": true,
        "hitPoints": 35,
        "animation": "burn"
      },
      {
        "id": "spore-vent-north",
        "kind": "spore-vent",
        "art": "hazardSpores",
        "size": 68,
        "x": 1810,
        "y": 1710,
        "state": "intact",
        "interactive": true,
        "hitPoints": 55,
        "animation": "idle"
      }
    ],
    "waves": {
      "layout": "bleeding-seam",
      "overrides": {
        "countMax": 12
      },
      "sequence": [
        {
          "at": 0,
          "count": 4,
          "types": [
            "skitter",
            "spitter"
          ]
        },
        {
          "at": 45,
          "count": 6,
          "types": [
            "skitter",
            "shrieker"
          ]
        }
      ]
    },
    "triggers": [
      {
        "id": "brazier-first-destroy",
        "event": "objectDestroyed",
        "conditions": {
          "objectId": "brazier-west"
        },
        "actions": [
          {
            "type": "message",
            "text": "Brazier ruptured: heat wave incoming."
          },
          {
            "type": "grantReward",
            "rewardId": "brazier-bonus"
          }
        ]
      }
    ],
    "objectives": [
      {
        "id": "burn-nests",
        "type": "destroy",
        "target": "spire",
        "count": 3,
        "required": true
      },
      {
        "id": "extract",
        "type": "reach",
        "target": "extraction",
        "count": 1,
        "required": true
      }
    ],
    "rewards": [
      {
        "id": "brazier-bonus",
        "type": "samples",
        "amount": 2,
        "trigger": "brazier-first-destroy"
      }
    ]
  },
  "signal-siege": {
    "schemaVersion": 1,
    "id": "signal-siege",
    "title": "Signal Siege (draft)",
    "layout": "bleeding-seam",
    "status": "draft",
    "terrain": [
      {
        "kind": "highGround",
        "x": 1460,
        "y": 1800,
        "w": 680,
        "h": 280
      },
      {
        "kind": "road",
        "x": 1780,
        "y": 1880,
        "w": 120,
        "h": 420
      }
    ],
    "zones": [
      {
        "id": "relay-overwatch",
        "kind": "hold",
        "x": 1800,
        "y": 2020,
        "radius": 110,
        "label": "Relay overwatch"
      }
    ],
    "dynamicObjects": [
      {
        "id": "cryo-vent-south",
        "kind": "cryo-vent",
        "art": "hazardCryo",
        "size": 70,
        "x": 1680,
        "y": 1950,
        "state": "intact",
        "interactive": true,
        "hitPoints": 45,
        "animation": "idle"
      }
    ],
    "waves": {
      "layout": "bleeding-seam",
      "overrides": {
        "countMax": 13,
        "intervalBase": 4.6
      },
      "sequence": [
        {
          "at": 0,
          "count": 4,
          "types": [
            "skitter"
          ]
        },
        {
          "at": 10,
          "count": 5,
          "types": [
            "skitter",
            "spitter"
          ]
        }
      ]
    },
    "triggers": [
      {
        "id": "hold-complete",
        "event": "objectiveComplete",
        "conditions": {
          "objectiveId": "hold-relay"
        },
        "actions": [
          {
            "type": "message",
            "text": "Relay overwatch locked. Sample credit released."
          },
          {
            "type": "grantReward",
            "rewardId": "hold-samples"
          }
        ]
      },
      {
        "id": "survive-complete",
        "event": "objectiveComplete",
        "conditions": {
          "objectiveId": "survive-static"
        },
        "actions": [
          {
            "type": "grantReward",
            "rewardId": "survive-req"
          },
          {
            "type": "grantReward",
            "rewardId": "survive-xp"
          },
          {
            "type": "message",
            "text": "Orbital static passed. Extraction requisition and XP cleared."
          }
        ]
      }
    ],
    "objectives": [
      {
        "id": "hold-relay",
        "type": "hold",
        "target": "relay-overwatch",
        "count": 6,
        "required": true
      },
      {
        "id": "survive-static",
        "type": "survive",
        "count": 8,
        "required": true
      },
      {
        "id": "extract",
        "type": "reach",
        "target": "extraction",
        "count": 1,
        "required": true
      }
    ],
    "rewards": [
      {
        "id": "hold-samples",
        "type": "samples",
        "amount": 3,
        "trigger": "hold-complete"
      },
      {
        "id": "survive-req",
        "type": "requisition",
        "amount": 25,
        "trigger": "survive-complete"
      },
      {
        "id": "survive-xp",
        "type": "xp",
        "amount": 15,
        "trigger": "survive-complete"
      }
    ]
  }
});
