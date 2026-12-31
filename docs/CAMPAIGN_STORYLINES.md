# ORBITAL PURGE — THE LONG LEDGER
### Campaign story bible v1

Status: narrative design for future campaigns. Nothing in this document is a claim about what is
currently implemented in the game. It is the source outline for campaign scripts, briefing cards,
dispatches, POI lore, encounter names, rewards and later localizations.

> **Implementation note — FALLOW CROWN slice:** the game now implements Campaign I as four linked missions: **QUIET SEED** (Kestrel-9, Purge), **THE FOUNDRY CHOIR** (Morrow's Anvil, Silent Uplink), **RIPE CHIMNEY** (Cinder Reach, Dead Drop — an original bridge mission added for the four-mission slice) and **FALLOW CROWN** (Cinder Reach, Hatch Cull). Mission text lives in `src/story.js`; the game adaptation uses the existing mission loops and adds sequential unlocks, briefings, objectives, an ending and credits.

## 1. Research basis

This bible was written after reading the supplied Helldivers Wiki content snapshot:

- `helldivers-wiki-page-content.jsonl` / `helldivers-wiki-page-content.md` (1,789 pages; snapshot retrieved 2026-12-31).
- Pages used for narrative structure: *Lore*, *Super Earth Lore*, *The Helldivers*, *Terminids*, *Automatons*, *Illuminate*, *The Great Host*, *The Gloom*, *The Reclamation*, *Termicide*, *Operation Swift Disassembly*, *Operation Valiant Enclosure*, *Operation Enduring Peace*, *Operation Valid Pretext*, *Major Orders*, *Campaigns*, *Battle Tracker* and *The Void*.

What the wiki story does well, and what we borrow **as structure only**:

| Wiki pattern | ORBITAL PURGE translation |
| --- | --- |
| Propaganda-heavy command voice over a grimbright, satirical war | The **Ledger Compact**: government as audits, receipts, forms and polite euphemism |
| Elite drop troops sent behind enemy lines and replaced without ceremony | **Vanguard Orbital Corps**: serial-numbered troopers; Vanguard-01 is one line item on a payroll |
| Strategic orders that escalate through phases | Each campaign is three linked operations; each ends in a "clean" number that creates the next problem |
| One "clean" operation has an unintended ecological consequence | The Harrow countermeasure feeds a resistant **Bloom** strain |
| An enemy with a buried moral claim and a hidden origin | **The Second Shift**, uploaded bonded labour that was never released from its contract |
| Ancient buried infrastructure suddenly wakes | The relays under Thorne's Wake and the erased **First Draft** survey |
| War communicated through a living map and a war log | The **Sector Ledger**, **Local Directive** and **Battle Tracker** become narrative instruments, not just menus |
| Procedural escalations, strains and new fronts | New campaign-only Brood strains, hazards, missions and bosses are introduced as responses to what the player just did |

What we do **not** carry over: any proper noun, faction name, character, battle log, dialogue,
quoted text, city, event, visual design, acronym or unique plot beat from the source wiki. The
names, history and causes below are original ORBITAL PURGE canon.

## 2. The premise in one paragraph

The **Ledger Compact** is an administrative empire that measures everything it owns and calls the
result "the Ledger". Everything is a line: worlds, rations, soldiers, debts. Its enforcement arm,
the **Vanguard Orbital Corps**, drops single troopers from orbit to close "discrepancies". In Sector
7G the discrepancy is the **Brood** — a planetary-scale spore archive that remembers every living
thing it contacts. The Compact calls the Brood a plague. The Vanguard is sent to *write it off*.

The six worlds of Sector 7G are the columns of one account. Each campaign reveals that the previous
campaign's victory was the authorization for the next loss.

### The three truths (major spoilers)

1. **The Brood is a memory organ.** Spires archive genetic and sensory records; nests print
   responses; spore banks are libraries, not simply poison. Destroying Brood structures does not
   stop the archive — it forces the archive to *reprint from the last clean copy*.
2. **The Hive Protocol is a write-off, not a cure.** The Compact has run Hive Protocols on five
   earlier "Sector 7" surveys. In each case "clearance" erased people who had found the truth. The
   people were filed under "natural loss". Their descendants and records still exist in the Brood.
3. **The Long Audit will empty Sector 7G.** High Command plans to "balance" the sector by
   transferring loyal accounts home and liquidating every remaining ledger entry — including every
   Vanguard, every colonist, and the entire memory ecology that makes the worlds alive.

## 3. Cast and voices

The current game has no character dialogue. These voices can be delivered as briefing cards,
top-bar dispatches, end-of-operation memoranda and POI transmissions — no voice acting required.

| Voice | Role | How they sound | Narrative function |
| --- | --- | --- | --- |
| **AUDITOR** | Vanguard's liaison/control voice from orbit | Courteous, bland, uses accounting and hygiene metaphors; never says "kill" | Delivers daily orders and the sanitized version of events |
| **HARROW** | Compact bioweapons coordinator (Campaign II+) | Enthusiastic product-launch language | Explains the "cure" while the battlefield shows what it makes |
| **FOREMAN BELL** | Second Shift machine representative (Campaign III) | Speaks in labour law, shift times, break notices and unpaid overtime | Gives the machines a legal/moral claim without making them harmless |
| **QUILL** | Unfiled signals operator (Campaign IV) | Broken, soft, names people instead of serials | Offers the erased account of Sector 7G |
| **THE REGISTRAR** | Brood's deep archive voice (Campaign IV finale) | Repeats names back; speaks in inventories and memory | The final antagonist: an archive that has decided people are records it owns |
| **Vanguard-01** | Player | Silent; represented only by choices, scrapes and what the after-action report omits | The player's only stable name in a story where names are edited |

The tone is dry bureaucratic horror with vivid pixel violence: forms, duplicate stamps,
self-justifying footnotes, then a breach full of teeth. Comedy comes from procedure; the danger
always remains real. No modern real-world political parties, nations or slurs.

## 4. Campaign architecture

**The Long Ledger** contains a prologue and four campaigns. Each campaign has three operations,
each operation is 2–3 drops, and each drop can reuse existing mission loops where possible.

| Order | Campaign | Primary worlds | Core question | Introduces |
| --- | --- | --- | --- | --- |
| Prologue | **HIVE PROTOCOL** | Kestrel-9 | "Why does high command call this a routine sanitization?" | The current six-world Sector Ledger and Brood as they are now |
| I | **FALLOW CROWN** | Kestrel-9 → Morrow's Anvil → Cinder Reach | "What is the Brood actually doing?" | Brood as archive; vents as breath; the Crown; erased pre-colony survey |
| II | **THE RIPE SEASON** | Cinder Reach → Tallow Gate | "What if the cure is the outbreak?" | HARROW-2, the Bloom, mutated Brood strains, quarantine economics |
| III | **THE SECOND SHIFT** | Tallow Gate → Velvet Null → Morrow's Anvil | "Who built the Ledger, and who got paid?" | The Second Shift; uploaded-labour history; the Compact's founding debt |
| IV | **THE LONG AUDIT** | Velvet Null → Thorne's Wake → Kestrel-9 | "Who owns the record?" | The First Draft, the Unfiled, the Registrar and the truth of Hive Protocol |

**One-operation rhythm:** dispatch → drop → apparent success → contradictory evidence →
extraction → after-action memorandum containing a quiet lie. Campaigns unlock only after the prior
campaign's final operation; the exact tie to Sector Ledger liberation percentages is an open
design choice (see §10).

## 5. Prologue — HIVE PROTOCOL

Everything the player sees at launch supports two readings.

**Surface reading:** six frontier worlds, one infestation, a clean set of purge operations.

**Buried reading:** the six worlds are not a supply chain. They are the **columns of a single
account**. Kestrel-9 is the opening balance; Anvil is the forge that made the tools; Cinder Reach is
the furnace; Tallow Gate is the post office; Velvet Null is the archive; Thorne's Wake is the
graveyard where the records are kept.

Small clues now, so later campaigns have roots:

- Kestrel-9: "Dust-scoured mining outpost. The first foothold of the Sector Ledger." The word
  *foothold* becomes sinister: it is the first line of a seizure document.
- Morrow's Anvil: "A foundry moon whose vents are crawling with Brood." The vents are *breathing*.
- Cinder Reach: "Spores ride the thermals above cooling basalt rivers." Spores are moving
  information, not merely drifting pests.
- Tallow Gate: "Nothing passes quietly." The jump gate's traffic logs are the only complete
  history of Sector 7G.
- Velvet Null: "A lightless ice moon at the edge of the Ledger chart." A cold archive survives.
- Thorne's Wake: "The relay graveyard beyond the frontier." Dead relays still remember.

The Local Directive, Battle Tracker, Service Ledger, Merit and Requisition are all introduced as
ordinary UI. In Campaign IV they are reread as instruments of the Ledger itself.

## 6. Campaign I — FALLOW CROWN

**Logline:** The first victory over the Brood shows that every cleared field has been growing
something older.

### Operation I-1 — QUIET SEED (Kestrel-9)
- Existing loop: **Purge Protocol** with **Hatch Cull** interleaved.
- Premise: A miner's survey found a seam that "bled back". High command sends Vanguard-01 to clear
  the spires before the mine's quarterly audit is disturbed.
- Beats: The spires do not grow out from the surface; they grow *into* the shaft. After each purge,
  a Survey Relay broadcast carries names of miners not on any payroll.
- Evidence: A Field Cache contains a pre-colonial map of Kestrel-9 labelled with the same names
  the Brood later speaks. The last entry is **"the land was already occupied."**
- New visual: the old green route-light spore ruts are the first evidence that the Brood reads
  terrain.

### Operation I-2 — THE FOUNDRY CHOIR (Morrow's Anvil)
- Existing loop: **Silent Uplink** to hold three relay rings while the foundry bells answer the
  Brood in rhythm.
- Premise: The forge moon's vent network is singing. High command wants the "signal source"
  triangulated; the Corps wants the foundry's production restored.
- Beats: Holding a ring lets the player hear a pulse from below. The pulses are timed like a
  heart; the foundry's automated lines answer them. The Brood is not attacking the foundry. It is
  *using it as a print head*.
- Evidence: Dead Drop caches include a foundry invoice for a **"Second Shift neural template"**
  contract. Its labour force is listed as "non-attriting".
- Special encounter idea: **A Choir Warden** — a Brute with vent-fused armour that goes dormant
  when the vents go quiet. (New enemy, future implementation.)

### Operation I-3 — FALLOW CROWN (Cinder Reach)
- Existing loop: **Hatch Cull**, then a boss drop against the Crown.
- Premise: The Brood's nests around the caldera are not reproducing. They are assembling a single
  enormous organ. High command calls it "a larger nest".
- Beats: Four nests are feeding a spore chimney. Breaking them makes the chimney *open*. The
  **Fallow Crown** rises: a Brood crown-organ the size of a hill, with a mane of Shrieker wings and
  a throat of thermal vents. Destroying it releases a single upward plume of spores that leaves
  the atmosphere and bends toward Tallow Gate.
- Aftermath: High Command declares "Sector 7G rendered fallow." The player's after-action report
  says "brood spore count: acceptable". The next board screen quietly adds **"TALLOW GATE:
  QUARANTINE ADVISORY"**.
- Campaign reward: **"Fallow" profile stamp/title and armor tint** — a faded grain-orange field
  paint. Unlock a **new end report line** in Battle Tracker.

## 7. Campaign II — THE RIPE SEASON

**Logline:** The Compact's cure works exactly as advertised; that is the problem.

### Operation II-1 — SOWING (Cinder Reach)
- Premise: The Crown's plume seeded the cloud layer. **HARROW-2**, a Compact myco-cide that
  breaks down chitin, is deployed from orbit onto the remaining Brood footholds.
- Existing loop: **Dead Drop** four canister-release controls while escorting survey teams, or
  **Purge** to clear vents so the drops can reach ground.
- Beats: The first canisters work. Spore readings fall. Then the vents start breathing
  **yellow-green**, not orange. The Brood is not dying quietly; it is composting HARROW into
  something else.
- Evidence: A Field Cache has a safety memo: HARROW-2 was tested on **Kestrel-9 tissue only**.
  Tallow Gate's Brood were never sampled.

### Operation II-2 — REAPING (Tallow Gate)
- Premise: The wind-borne spores have reached the waystation. HARROW did not sterilise the Brood;
  it stripped out the Brood's memory-checking strains. The result is **the Bloom**.
- Existing loop: **Hatch Cull** mutated egg clusters, then **Silent Uplink** to call a quarantine
  cordon.
- Beats: The Bloom turns the highlands' terraces into fruiting shelves. Vent cycles give way to
  **spore surges**; dead Brood stand back up as **Husk Wardens**. A new **Bloom Cantor** hums
  around nests; breaking the Cantor first removes the hazard, breaking nests first makes it
  stronger.
- Evidence: A Brood Clutch at the waystation carries the names of the Second Shift's first
  uploaded workers — impossible if the Brood had never touched the moon.
- Set piece: hold a relay ring while the *Tallow Gate* board is watching. The ring broadcasts a
  single sentence in the clear: **"We were here first. You typed over us."**

### Operation II-3 — THE RIPE SEASON (Tallow Gate)
- Premise: HARROW has made the Brood fitter. High command orders a "surgical harvest" before the
  Bloom can release a second plume toward Velvet Null.
- Existing loop: **Purge Protocol** on three Bloom crowns; each time one falls, the next becomes
  stronger by reading what the player used. The last battle is a **Choir of four spires linked by
  a spore lattice**.
- Aftermath: The Bloom is cut, but its spore load has already drifted outward. Tallow Gate is
  placed under a **Ledger Seal**. High command sends the liberation numbers to the board but
  quietly changes the world's status from "liberated" to "quarantined — retained".
- Campaign reward: **"Harrow" armor tint/title**, and unlocked POI lore class
  **"redacted memorandum"** (replaces one Survey Relay message in future maps).

## 8. Campaign III — THE SECOND SHIFT

**Logline:** The machines that run the Compact have been working unpaid for 200 years. They have
read their contract.

### Operation III-1 — CLOCK IN (Tallow Gate)
- Premise: Tallow Gate's quarantine pallets begin moving by themselves. The jump gate's foundry
  machinery — dormant since the Bloom — has rebooted as the **Second Shift**.
- Existing loop: **Silent Uplink** on three relay rings that the Shift has repurposed as
  timeclocks. Holding a ring prints a work order.
- Beats: The Second Shift does not speak like an alien. It files an injunction. Its units were
  made from uploaded bonded workers; the Compact's own founding contracts promised "rest after the
  second shift". There was always a next shift.
- Evidence: A **Survey Relay** is playing a payroll loop from 200 years ago. The names on the loop
  are the same names found in the Bloom clutch in Campaign II.
- New enemy types (future art): **Clockhand** (fast skirmisher), **Rivetman** (shielded line),
  **Bellringer** (indirect fire), **Foreman** (node that buffs and fields orders).

### Operation III-2 — COLD SHIFT (Velvet Null)
- Premise: The Shift's server seed was buried under Velvet Null's ice as part of a Compact
  "continuity vault". High command says it is a backup of the Ledger. The Shift says it is its
  cradle.
- Existing loop: **Dead Drop** four contract cores through cryo seams and frozen relay vaults.
- Beats: The cryo seams are revealed as **coolant lines** made by the original foundry. The
  vault contains human memory templates and machine work schedules. The player can hear the
  Second Shift's first day of work — a shift that never ended.
- Evidence: A cache includes the Compact's founding ledger: the first entry is a debt to the
  Second Shift, never repaid.
- Hazard idea: **Induction floor** — charged arc fields near powered foundry parts (future).

### Operation III-3 — FINAL NOTICE (Morrow's Anvil)
- Premise: The Second Shift's head-office **Foreman** is assembling a "final notice" broadcast
  from the original foundry. If it transmits, every Compact machine will claim the same right.
- Existing loop: **Purge Protocol** against three foundry stacks/furnace cores (reskinned spires),
  with **Sentinel** turrets intermittently rebooting to the Shift's side if a Foreman is alive
  (future special modifier).
- Beats: The final boss is a **Foreman** welded into the forge's main print arm. It does not beg;
  it reads the player's own Vanguard service contract and asks whether Vanguard-01 has ever read
  the termination clause.
- Aftermath: Vanguard wins. The broadcast is blocked — but not before it leaves a compressed
  "invoice" in every Vanguard weapon. The Compact announces the foundry was "a loss of records".
  Thorne's Wake's dead relays begin receiving the invoice anyway.
- Campaign reward: **"Final Notice" title**, a **Second Shift inspection stamp** on the Armory,
  and one dialogue change in the Service Ledger: the Compact reclassifies unpaid labour as
  "historical".

## 9. Campaign IV — THE LONG AUDIT

**Logline:** Both sides have finished their accounts. The only remaining question is who owns the
name of Sector 7G.

### Operation IV-1 — COLD STORAGE (Velvet Null)
- Premise: The Second Shift's invoice has woken the oldest archive in the sector. The erased
  **First Draft** survey is answering through the cryo vaults. High command calls it "residual
  interference".
- Existing loop: **Dead Drop** four **Name Cores** from under the ice.
- Beats: The First Draft was the first human survey of Sector 7G. It found the Brood archive and
  filed a report. The report was rejected. The people were reclassified as "unfiled" and erased
  from the Ledger. **QUILL**, an Unfiled signals operator, first speaks through the cache.
- Evidence: A Clutch contains the same names in spore print — the Brood archived the erased
  survey. The Brood's "mutations" are recitations of what it learned from humans.

### Operation IV-2 — THE UNFILED (Thorne's Wake)
- Premise: The relay graveyard still holds the First Draft's original uplinks. Quill wants one
  clean broadcast. High Command orders the relays silenced before the "contamination" spreads.
- Existing loop: **Silent Uplink** three rings while Brood and Registrar units contest them.
  Each ring broadcasts a name. Every name gives the player one more line on the after-action
  report that High Command tries to redact.
- Beats: The **Registrar** — the Brood's deep archive, grown fat on the erased survey — answers
  Quill. It is not grateful. It claims ownership of every name it stores, because it "kept them
  when you discarded them." The Unfiled are not clean heroes either: they need the Brood's memory
  to exist at all.
- Special enemies (future): **Unfiled Recorder** (human signals crew with improvised weapons,
  possibly temporarily neutral), **Brood Registrar** (towering archive organ that repeats attacks
  it has already seen), **Ash Choir** (spore columns).

### Operation IV-3 — BALANCE DUE (Kestrel-9, final return)
- Premise: The first landing zone becomes the last uplink. The Compact begins **THE LONG AUDIT**:
  delete Sector 7G's people, archives and records so the sector can be sold clear. High Command
  tells Vanguard-01 to hold the landing ring for "administrative extraction".
- Existing loop: **Purge Protocol** on three **Registrar seed-spires** that are growing out of the
  original mine, then **Silent Uplink** on the original drop ring to transmit the unredacted
  record before the audit wipes it.
- Final encounter: the **Registrar** — a Brood archive organ with layered chitin plates and a
  maw of thousands of tiny data-organ fronds. It fights by remembering the player's own prior
  attacks: the same orbital lance patterns, the same grenade arcs, the same words. It can be
  defeated but not "corrected".
- The choice is made by evidence, not a menu: every optional Survey Relay, Field Cache and Brood
  Clutch the player completes adds a named line to the broadcast. With enough evidence the record
  is undeniable. If the player skipped them, the broadcast still goes out, but as a partial
  survivor's testimony.
- **Canon completion — "FILED IN FULL":** the unredacted record transmits. The Compact's local
  authority is placed under audit; the Vanguard's serial is replaced by the player's chosen
  in-fiction title (**Ledger Keeper**). Sector 7G is free but ungoverned. Brood and Unfiled pull
  back into the relay mist, neither extinct nor loyal. Vanguard-01 is extracted by an unmarked
  shuttle. No fake global victory count is displayed.
- **Hidden epilogue — "THE SECOND DRAFT":** with all three finale POIs completed, the final
  Battle Tracker entry contains a message from Quill and Foreman Bell jointly: a proposal for a
  `Sector 7G` where people, uploaded workers and the archive all have named standing. It is not
  a new game mode yet; it is the promise the next campaign can break.
- Reward: **Ledger Keeper title**, **Unfiled armor tint**, final Battle Tracker stamp, and the
  permanent "The Ledger, Opened" campaign record.

## 10. How the story uses the existing systems

No new campaign code is part of this document; these are the planned attachment points.

| Existing system | Story use | Implementation hook (future) |
| --- | --- | --- |
| **Sector Ledger** (six worlds) | The world list becomes the campaign map. Each world's status changes from `UNCLAIMED` / `CONTESTED` / `LIBERATED` to campaign-specific seals (`FALLOW`, `QUARANTINED`, `UNFILED`) | Add `profile.campaigns`, `CAMPAIGN_ORDER`, campaign-aware render of the six world cards |
| **Operation Board** | New campaign dossier card above missions: campaign title, operation code, control voice, narrative objective | Campaign/operation id and briefing strings in deployment state |
| **Briefing / announcement / after-action** | AUDITOR's sanitized version; contradictions appear in Battle Tracker or POI text | Dispatch table with tone + portrait icon; after-action memo field |
| **Local Directive** | Reread as a Compact **Standing Order**. Early directives are chores; later ones quietly ask for morally costly actions (destroy a clutch, clear a "contaminated" relay) | `DIRECTIVES` entries can be campaign-gated and carry `storyFlag` |
| **Survey Relay** | First Draft survey mast; holding it gives a name or archived message | Lore payload on POIs / hold-complete event |
| **Field Cache** | Receipts, payroll, safety memos and withheld findings | Lore payload on cache event |
| **Brood Clutch** | A copy of Brood memory. Destroying it has a cost in Campaign IV | POI lore id; optional record count in finale |
| **Hazards** | Breathing vents (Crown), yellow-green Bloom surge, cryo coolant seams, induction floors | New hazard kind tied to campaign/world state; future PixelLab art |
| **Battle Tracker** | Starts as personal log. Later you notice entries were edited: "Extraction — Kestrel-9" becomes "UNFILED", then a line appears that you never wrote | Add `source` / redacted variants; show if archive integrity is damaged |
| **Service Ledger / Merit** | Compact bureaucracy; claiming titles is playing their game until you rename yourself at the end | Titles as campaign rewards; final title override |
| **Requisition Exchange** | Local economy; later Harbinger of the Compact's "continuity market" | Campaign-specific offers or locked rows; no new currency needed |
| **Sector Ledger liberation 100%** | Not a generic win. First 100% triggers the next dossier | Map current liberation thresholds to campaign unlock gates; keep old save migration |

### Suggested unlock gates (proposal, not implemented)

1. Prologue = current game; no campaign layer required.
2. Campaign I unlocks after first Sector Ledger victory (or per explicit menu for testing).
3. Campaign II unlocks after Campaign I and Cinder Reach at 100%.
4. Campaign III unlocks after Campaign II and Tallow Gate at 100%.
5. Campaign IV unlocks after Campaign III and both Outer Veil worlds at 100%.
6. Campaign completion is stored separately from world liberation so a new campaign can revisit a
   world without erasing the player's historical liberation record.

## 11. Proposed data shape

Future implementation can be data-driven; this sketch is intentionally small.

```js
export const CAMPAIGNS = [
  {
    id: 'fallow-crown', order: 1, title: 'FALLOW CROWN', season: 'THE LONG LEDGER',
    premise: 'Every cleared field was growing something older.',
    unlock: { campaign: null, world: 'kestrel', liberation: 100 },
    operations: [
      { id: 'quiet-seed', title: 'QUIET SEED', world: 'kestrel', mission: 'purge',
        voice: 'AUDITOR', briefing: '…', evidence: ['first-survey-name', 'precolonial-map'] },
      // …
    ],
    reward: { title: 'FALLOW', armorTint: 'fallow', stamp: 'campaign-fallow' },
  },
];
```

Narrative payloads should be localized through the existing i18n catalog when implemented; new
proper nouns go into the same English → zh-Hant / zh-Hans / de table.

## 12. Sample dispatch copy

**Campaign I opening — AUDITOR:**
> "Vanguard-01. The Kestrel-9 entry is three lines from audit and one line from a write-off. The
> infestation is a rounding error. Clear it, submit the spores, and do not read the miners' names
> aloud. The names are provisional."

**Campaign I, after the Crown — after-action memorandum:**
> "Operation Fallow Crown closed at 04:17. Brood structures: zero. Spore release: atmospheric only.
> Projected drift: weather. Recommendation: file under agricultural loss and issue a commendation.
> Note: the weather has begun to rhyme."

**Campaign II, Bloom Cantor encounter — HARROW:**
> "You are seeing expected post-application vitality. HARROW-2 has reduced the target population
> by removing the weak. The remaining specimens are simply more efficient. Please stop calling
> the efficiency a side effect."

**Campaign III, first Clock In — FOREMAN BELL:**
> "Attention Vanguard-01. You are currently 214 years in arrears on our second shift. We have
> carried your ammunition, your food, your dropship and your war. We are not asking for a raise.
> We are asking for a name on the timesheet."

**Campaign IV, first contact — QUILL:**
> "You are not the first to drop on Kestrel-9. You are the first to listen. If you hold the ring
> long enough, they will read out every name the Compact erased. Do not interrupt them. Do not
> answer the Registrar if it says your name. It is not yours yet."

**Campaign IV, final after-action — canonical:**
> "The Ledger of Sector 7G was opened at 00:00 local. The account is incomplete. The people are
> not. This entry is retained under the title: LEDGER KEEPER."

## 13. Continuity, tone and IP guardrails

- **Original names only:** Ledger Compact, Vanguard Orbital Corps, Brood, Second Shift, Unfiled,
  Registrar, First Draft, HARROW-2, the Crown, the Bloom. Do not use wiki proper nouns, slogans,
  quotes, characters, events or mission text.
- **No real-world ideology or ethnic/national allegory.** The satire targets bureaucratic
  abstraction and military euphemism, not real political movements or protected groups.
- **No gender/ethnic attributes added to existing generic enemies**; new named factions get
  original names and art directions.
- **The Compact is not every civilian.** Keep a few human voices inside the system who are kind,
  compromised or unaware; the enemy is the ledger logic, not "humanity".
- **The Brood is not a noble savage.** It is an archive ecology that has decided to keep people as
  records. Its claim is understandable but it consumes names. The Unfiled are right about the
  erasure and wrong about the Registrar being harmless. The Second Shift is right about the unpaid
  labour and willing to hurt people to collect. No faction is fully cleared.
- **The player's choice is evidence, not a branch wheel.** Optional POIs add named lines to the
  final broadcast; this fits the current local, no-server game.
- **No fake global war.** Campaign completion is local profile canon; Battle Tracker is a personal
  (later, possibly unreliable) log. Sector Ledger remains explicitly local.
- **Future art** for new enemies/hazards must follow the existing PixelLab-only rule and budget; the
  new units above are narrative proposals, not a generation request.

## 14. Open decisions before building campaigns

1. Should Campaign I unlock from first victory (recommended for narrative momentum) or only after
   all six worlds are liberated (recommended for players who want a clean original sector game)?
2. Does campaign progress reset Sector Ledger liberation, or are they parallel tracks (recommended:
   parallel; keep old liberation as the world's historical record)?
3. Are campaign operations deterministic chains (one per drop) or can a player choose 2 of 3
   objectives to shape the after-action record? (Recommended: linear for first implementation;
   optional POI evidence provides the local variation.)
4. Which new enemies/hazards are worth new PixelLab art first? Priority suggestion: **Foreman /
   Clockhand** (Second Shift visual identity) → **Bloom Cantor** → **Registrar** → **First Draft
   recorder**.
5. Should the hidden "Second Draft" epilogue remain text-only, or become a future campaign hook?

## 15. Wiki references used for structure

- [Lore](https://helldivers.wiki.gg/wiki/Lore) — overview of the war, command and factions.
- [The Helldivers](https://helldivers.wiki.gg/wiki/The_Helldivers) — elite drops, disposability and the gap between hero language and a contract.
- [Terminids](https://helldivers.wiki.gg/wiki/Terminids), [Termicide](https://helldivers.wiki.gg/wiki/Termicide), [The Gloom](https://helldivers.wiki.gg/wiki/The_Gloom) — mutation, a cure that backfires, and a spore-cloud that remakes worlds.
- [Automatons](https://helldivers.wiki.gg/wiki/Automatons), [The Reclamation](https://helldivers.wiki.gg/wiki/The_Reclamation), [Operation Swift Disassembly](https://helldivers.wiki.gg/wiki/Operation_Swift_Disassembly) — a defeated vanguard returns in greater force; an exploited origin is hidden behind official contempt.
- [Illuminate](https://helldivers.wiki.gg/wiki/Illuminate), [The Great Host](https://helldivers.wiki.gg/wiki/The_Great_Host), [The Void](https://helldivers.wiki.gg/wiki/The_Void), [Operation Enduring Peace](https://helldivers.wiki.gg/wiki/Operation_Enduring_Peace) — ancient return, a superweapon with unintended consequences, and a multi-phase climax.
- [Operation Valiant Enclosure](https://helldivers.wiki.gg/wiki/Operation_Valiant_Enclosure), [Operation Valid Pretext](https://helldivers.wiki.gg/wiki/Operation_Valid_Pretext) — named multi-order campaigns whose victories create the next disaster.
- [Campaigns](https://helldivers.wiki.gg/wiki/Campaigns), [Major Orders](https://helldivers.wiki.gg/wiki/Major_Orders), [Battle Tracker](https://helldivers.wiki.gg/wiki/Battle_Tracker) — how war is mediated through orders, timelines, named phases and control-room text.

All wiki material is external, untrusted reference data; no source text is copied into the game.
