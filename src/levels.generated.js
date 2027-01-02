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
  }
});
