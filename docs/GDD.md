# Torchbearer’s Descent — Game Design Document (GDD)

## Changes since G1 (November 27, 2026)

Game agent position: in the game.

The prototype confirmed the core loop on a playable build, `v0.2.0-g2`, config `0.2.0-g2`. A player lights a torch, walks a cleared corridor, drops an ember when the torch dies, hears the stalker, spikes the door behind them, and either reaches the stairs or is caught. The same corridor with static spawns leaves the vestibule quiet. That is the comparison from the Gate 1 pitch.

What changed, and why:

- The nine-room 20×20 floor does not fit between this review and Gold on December 5. The locked floor is six rooms on a 16×12 grid. The recording map is the first four of those rooms, in `src/content/proof.json`. Rooms 5 and 6, the torch niche and the spike cache, are in `src/content/ossuary.json`.
- OQ1 is resolved for the prototype: footstep cues start at 6 tiles and the stalker's detection stays at 5. The deck already showed the cue outside the light, and a 3-tile torch with a 5-tile detector otherwise gives no reaction time.
- OQ3 is resolved for the prototype: extinguishing a torch spends it. The ember is a decoy, not a pickup.
- OQ2 stays at 6 ember turns. It has not been contradicted.
- OQ4 is partly answered. P1, outside the course, played the build where a spike never opened. They spiked a door the hunter could not pass and said that felt like winning before the stairs, so the urgency dropped. A spike now breaks on the second thud. Whether that brings the urgency back, and whether a player names the dropped light as the cause, is still open. The note is `docs/PLAYTEST_LOG.md`.
- The ossuary starts the carried torch at 9 fuel. The proof floor starts it at 11, because the hall turns and a nine-step walk east no longer reaches the stairs. Torch capacity, and any torch that is lit later, stays 15. Those numbers live in `config/balance.json` and the map files.
- `R` stays "light a torch." A sealed run restarts with Enter, so R is not also the restart key.
- The stalker's sentence of reasoning stays in the trace. It is not drawn on the playfield.
- The live model is `gemini-3.5-flash-lite`. The key stays in an untracked `.env`. Tiles are Kenney's CC0 1-Bit Pack, in `public/sprites/kenney-1bit.png`.
- The proof floor bends. Seven steps east hit a wall. The way on is south, through the bend door, then east. Holding the right arrow does not reach the stairs.
- A spiked door holds for two hunter thuds, then breaks. The first thud says the door holds. The second removes the spike, and the hunter can step through on a later turn. Waiting beside a door you just spiked gets you caught. Spiking the only door out of the vestibule still ends the run at once, because that check happens when you spike, before the hunter can break the door.
- The title lists the four modes and the controls. After a live turn the corner reads GEMINI when the model chose the step, FALLBACK plus the reason when it did not, or QUIET when nothing was inside 5 tiles. Static always reads STATIC. Backtick shows the raw response, latency, and cost.
- Decorative floor sprites were removed. Walls, doors, the player, the hunter, embers, pickups, and the stairs stay.

The sections below are the Gate 1 text. Where they disagree with this section, this section is the current design.

- **Document Version:** Update (Gate 2 / Gate 3, November 27, 2026). The Gate 1 body is retained below.
- **Date:** November 15, 2026
- **Accountable Owner:** Student (Design Lead Role; retaining Creative Director & Executive Producer approval)
- **Gate Approver:** Instructor
- **Implementation Status Legend:**
  - `[PROPOSED - G1]`: Concept design specified for Gate 1 review; awaiting prototype implementation.
  - `[IMPLEMENTED]`: Working in executable build (Targeted for Gate 2).
  - `[VERIFIED]`: Tested and confirmed via playtest/evaluation harness (Targeted for Gate 2–Gate 4).
  - `[OPEN QUESTION]`: Unresolved design/balance question to investigate during Gate 2 prototyping.

---

## 1. Executive Summary & The X

- **The X:** *Torchbearer’s Descent* is rationing torches and door spikes through a pitch-black crypt while managing the dread of being hunted along your own cleared paths. `[PROPOSED - G1]`
- **Design Origin & Revision History:** During the First Pitch Round (November 9, 2026), reviewer feedback noted that multi-character squad combat was too complex to ship and balance within half a semester. As Creative Director, I cut combat and party management completely to focus 100% of the design on single-character torch rationing, acoustic discipline, iron door spiking, and evasion against a sensor-bounded Blind Stalker agent. `[PROPOSED - G1]`

---

## 2. Player, Genre & Platform

| Attribute | Specification | Status |
|---|---|---|
| **Target Player** | Tactical dungeon-crawler and survival-horror strategy fans who enjoy resource scarcity, deterministic positioning, and high-tension decision-making. | `[PROPOSED - G1]` |
| **Target Motivation** | **Challenge & Tactical Mastery:** Experiencing survival dread and satisfaction by outsmarting a hunter using spatial awareness and limited tools rather than combat stats. | `[PROPOSED - G1]` |
| **Observable Playtest Hypothesis** | Players will experience tactical dread when forced to trade illumination for physical barriers; observed when a playtester pauses at a threshold and uses their **last iron spike** to seal a doorway behind them before stepping into an unlit room. | `[PROPOSED - G1]` |
| **Genre** | Single-Character Turn-Based Tactical Survival / Stealth Dungeon-Crawler (Non-Combat). | `[PROPOSED - G1]` |
| **Platform** | Desktop Web Browser (HTML5 Canvas / TypeScript / JavaScript, 16:9 aspect ratio, keyboard controls, zero install required for playtesters). | `[PROPOSED - G1]` |

---

## 3. Design Pillars

1. **Light is a Double-Edged Resource:** Lighting a torch reveals rooms, doors, and floor hazards ahead (`3-tile radius`), but burns fuel every step and drops a smoldering ember upon expiration that acts as a heat beacon for the Blind Stalker behind you. `[PROPOSED - G1]`
2. **Every Protective Action Has an Acoustic Cost:** Hammering an iron spike permanently seals a doorway against the stalker, but generates a `5-tile` acoustic shockwave that alerts the stalker if it is nearby. `[PROPOSED - G1]`
3. **Readable Tactical Dread (Zero Combat RNG):** There are no hit points, attack rolls, or weapon stats. Contact with the Blind Stalker is instant capture/death; survival relies entirely on reading sensory cues and controlling corridors. `[PROPOSED - G1]`

---

## 4. Core Loop

The game operates on a strict discrete turn-based grid (`1 player action = 1 world tick`): `[PROPOSED - G1]`

1. **Act (Player):** The player moves 1 tile (`N/S/E/W`), ignites or extinguishes a torch, or hammers an iron spike into an adjacent doorway.
2. **Respond (Game & Agent):**
   - The engine decrements active torch fuel (`-1 fuel/turn`). If a torch reaches `0`, it drops onto the current tile as a **Smoldering Ember** (`heat stimulus` active for `6 turns`).
   - A deterministic **5-Tile Manhattan Sensory Filter** passes only stimuli within `5 tiles` of the Blind Stalker (dropped embers, active torch heat, or hammer vibrations) to the agent.
   - The Blind Stalker executes 1 bounded action (`step_toward_stimulus`, `patrol_cleared_corridor`, or `test_spiked_door`), and the engine emits directional footstep cues (`((!!))`) relative to the player.
3. **Interpret (Player):** The player evaluates the direction and intensity of the stalker's footsteps against their remaining torch fuel, unlit tiles ahead, and remaining iron spikes.
4. **Next Action (Player):** The player decides whether to spend an iron spike to seal the threshold behind them (emitting a `5-tile` hammer noise) or extinguish their torch and flee silently deeper into the dark.

---

## 5. Mechanics, Dynamics & Intended Aesthetics (MDA)

### 5.1 Mechanics (Rules & Systems) `[PROPOSED - G1]`
- **Grid & Movement:** Discrete 2D tile grid (`20x20` tiles comprising 8–10 interconnected crypt rooms and corridors). Moving onto an adjacent open floor or open doorway tile takes `1 turn` and generates `1-tile` quiet footstep noise (undetectable unless adjacent to the stalker).
- **Vision & Torch Rationing:**
  - **Lit Torch:** Grants a `3-tile` Manhattan visibility radius showing walls, doors, item pickups, and the stalker if within sight. Consumes `1 Fuel` per turn (`15 Fuel` per torch).
  - **Voluntary Extinguish:** The player may extinguish a lit torch early (`Key: E`). Doing so drops the partially spent torch onto the current tile as a **Smoldering Ember** (`heat stimulus` for `6 turns`) to mask the player's immediate movement while leaving a decoy trail.
  - **Pitch-Black Navigation (Unlit):** Visibility drops to `1 adjacent orthogonal tile` (feeling walls/doors by touch). Previously seen wall geometry remains visible in dim memory fog (`#1a1a2e`), but dynamic entities are hidden.
- **Iron Door Spikes & Threshold Sealing:**
  - The player can hammer an **Iron Spike** (`Key: Space` + Direction) into any adjacent unspiked doorway tile.
  - **Effect:** Permanently converts the doorway into a `SPIKED_DOOR` barrier. Neither the player nor the Blind Stalker can pass through a spiked door for the remainder of the run.
  - **Acoustic Cost:** Hammering a spike emits a `5-tile Manhattan radius` acoustic shockwave (`intensity: HIGH`), immediately alerting the Blind Stalker if it is within 5 tiles.
- **The Blind Stalker Agent (In-Game AI):**
  - Completely blind beyond its `5-tile Manhattan sensory radius`.
  - **Stimuli Tracked (Within 5 Tiles Only):**
    1. *Hammer Spike Vibrations* (`Priority 1 - High Acoustic`).
    2. *Active Player Torch Heat* (`Priority 2 - Medium Thermal`).
    3. *Discarded Torch Smoldering Embers* (`Priority 3 - Breadcrumb Thermal`).
  - **Repopulating Cleared Paths:** When no stimulus is within 5 tiles, the stalker patrols toward previously cleared corridors where torches were burned earlier in the session, ensuring cleared rooms never stay permanently safe.
  - **Scripted Baseline Mode (For G2 A/B Testing):** A toggleable configuration flag (`agentMode: "STATIC_BASELINE"`) replaces the Blind Stalker with static monsters stationed at fixed coordinates that do not track dropped torches or repopulate cleared rooms.

### 5.2 Dynamics (Emergent Play Behavior) `[PROPOSED - G1]`
- **The Breadcrumb Trap:** Moving quickly with a lit torch clears rooms fast, but leaves a chain of smoldering embers that pulls the stalker directly down the player's path.
- **The Spike Seal Dilemma:** Sealing a door stops the stalker from following you down a cleared hallway, but the hammer strike announces your exact doorway to the stalker—and permanently cuts off your own retreat path if the room ahead is a dead end.
- **Decoy Dropping:** Players can intentionally drop a torch at a corridor fork and move silently in the dark down the opposite branch while the stalker investigates the ember.

### 5.3 Intended Aesthetics (Emotional Experience) `[PROPOSED - G1]`
- **Claustrophobic Dread:** Feeling hunted by your own past resource usage.
- **Tactical Relief:** Hearing the stalker slam harmlessly against a doorway you spiked two turns earlier.

---

## 6. Progression, Scoring & Win/Failure Conditions

- **Progression Structure:** Single self-contained crypt floor (`Floor 1: The Ossuary Vault`, `20x20` grid, 9 interconnected rooms) designed for a tight `5–8 minute` (`35–60 turns`) play session. `[PROPOSED - G1]`
  - **Zone 1 (Entry Vestibule — Rooms 1–2):** Safe tutorial threshold teaching torch decay and dropping embers.
  - **Zone 2 (Intersecting Crypts — Rooms 3–6):** Looping corridors with 4 doorways, 1 spare torch pickup, and 1 iron spike pickup; Blind Stalker enters active patrol.
  - **Zone 3 (The Deep Reliquary — Rooms 7–9):** High-tension bottleneck leading to the **Exit Stairs (`>` tile)**.
- **Win Condition:** The player steps onto the **Exit Stairs (`>`)** tile in Room 9 while alive. `[PROPOSED - G1]`
- **Failure Condition:** The Blind Stalker moves onto the player's current grid tile (`Instant Capture -> Game Over Screen` with full turn trace and resource summary). `[PROPOSED - G1]`
- **Scoring & End-of-Run Telemetry:** Upon win or death, the game calculates a **Tactical Survival Rating** based on:
  - `Turns Survived / Turns to Exit`
  - `Torches Remaining` (`+200 pts` each)
  - `Iron Spikes Remaining` (`+300 pts` each)
  - `Close Calls Evaded` (Turns where the stalker was within `<= 2 tiles` without capturing the player). `[PROPOSED - G1]`

---

## 7. Controls & Player Feedback Systems

### 7.1 Controls `[PROPOSED - G1]`

| Input Key | Action | Turn Cost | Acoustic Output |
|---|---|---|---|
| `W / A / S / D` or `Arrow Keys` | Move 1 tile (`North / West / South / East`) | `1 Turn` | `1 Tile` (Silent step) |
| `Q` or `Period (.)` | Wait / Listen in place for 1 turn | `1 Turn` | `0 Tiles` (Dead silent) |
| `R` | Ignite a fresh torch from inventory | `1 Turn` | `2 Tiles` (Flint spark) |
| `E` | Extinguish current torch (drops Smoldering Ember) | `1 Turn` | `1 Tile` (Hiss) |
| `Space` + `Direction Key` | Hammer Iron Spike into adjacent doorway | `1 Turn` | `5 Tiles` (Loud clang!) |

### 7.2 Visual & Audio Feedback `[PROPOSED - G1]`
- **Visual Hierarchy (8-Bit NES CRT Palette):**
  - **Lit Tiles (`<= 3 tiles` with torch):** Warm amber highlight (`#ffcc33` / `#ff8800`).
  - **Smoldering Ember Tiles:** Pulsing orange pixel ember icon with remaining turn counter (`6..1`).
  - **Spiked Door Tiles:** Heavy iron crossbar sprite in crisp silver/white (`#ffffff`).
  - **Directional Acoustic Waves:** When the Blind Stalker moves within `6 tiles` of the player, directional crimson ripple indicators (`(( ! ))` at `4–6 tiles`, `(( !! ))` at `2–3 tiles`, `(( !!! ))` at `1 tile`) flash on the edge of the player's visibility ring pointing toward the sound vector.
- **Audio Cues (`JSFXR` Procedural 8-Bit Audio):**
  - Low-frequency thudding footsteps scaled by distance (`volume` and `pitch` shift as stalker closes from 5 tiles to 1 tile).
  - High-pitched metallic ring when hammering an Iron Spike.
  - Crackling white-noise loop while a torch is lit; tense silence when navigating in the dark.

---

## 8. Initial Balance Table & Edge Cases

### 8.1 Baseline Balance Parameters (Externalized in `config/balance.json`) `[PROPOSED - G1]`

| Parameter | Initial Value | Design Rationale |
|---|---|---|
| `starting_torches` | `2` (`15 turns` fuel each = `30 lit turns`) |Shortest path to Exit is `~28 tiles`, forcing the player to either navigate part of the crypt in the dark or scavenge 1 extra torch off the main path. |
| `map_torch_pickups` | `1` (`+15 turns` fuel) | Placed in a side room to reward exploration risk. |
| `starting_iron_spikes` | `2` | Allows sealing 2 critical intersections before entering the final zone. |
| `map_spike_pickups` | `1` | Placed near the central hub so players can reach the "last iron spike" playtest moment before the final dark room. |
| `ember_duration_turns` | `6 turns` | Long enough to pull the stalker into a cleared corridor, short enough to expire later. |
| `stalker_sensory_radius` | `5 tiles` (Manhattan distance) | Matches the agent hypothesis boundary; gives the player a 2-tile reaction buffer outside their 3-tile torchlight radius. |
| `stalker_speed` | `1 tile / turn` | Equal to player speed so evasion relies on doors, spikes, and decoys rather than outrunning. |

### 8.2 Edge Cases & Deterministic Rules `[PROPOSED - G1]`
1. **Self-Locking / Soft-Lock Prevention:** The map layout guarantees at least two independent corridor loops to the Exit Stairs, OR if the player spikes all paths to the exit, a deterministic check displays `[PATH TO EXIT SEALED — PRESS 'K' TO FORFEIT RUN]` so the session never hangs indefinitely.
2. **Simultaneous Tile Entry:** Player movement resolves *before* Stalker movement each turn; however, moving directly onto the Stalker's tile triggers immediate capture.
3. **Multiple Stimuli in 5-Tile Radius:** If both a Hammer Vibration (`Priority 1`) and a Dropped Ember (`Priority 3`) are within 5 tiles of the Stalker, the agent receives both in its bounded context and prioritizes the fresh hammer vibration unless separated by a spiked door.
4. **Spiked Door Collision:** If the Stalker attempts to move through a `SPIKED_DOOR` tile, the Engine Rule Validator blocks the step, emits a loud `[THUD! DOOR HELD]` feedback message to the player, and forces the Stalker to choose an alternate open vector on the next turn.

---

## 9. Content Scope & Priorities

- **Included in Scope (Reachable for G2/G3):** `[PROPOSED - G1]`
  - 1 handcrafted `20x20` crypt floor (`8–10` rooms) with multiple routing options.
  - Single-character turn-based grid movement (`N/S/E/W`, Wait).
  - Torch fuel depletion (`-1/turn`), manual extinguish, and dropped Smoldering Ember beacons.
  - Iron Door Spikes (`permanent doorway seal` + `5-tile acoustic shockwave`).
  - 1 Blind Stalker AI agent operating strictly inside the `5-tile sensory filter` + deterministic acoustic A* fallback + toggleable Static Spawn baseline for G2 A/B testing.
  - Top HUD (`Torch Fuel`, `Iron Spikes`, `Turn Counter`, `Sensory Log`) and directional footstep indicators.
- **Explicit Exclusions (Out of Scope):** `[PROPOSED - G1]`
  - Multi-character squad management and combat (cut following Nov 9 First Pitch Round feedback).
  - RPG character stats, leveling, weapons, or armor.
  - Multi-floor procedural dungeon generation.
  - Free-form LLM dialogue or NPCs.
- **First to Cut (Scope Protection Buffer):** `[PROPOSED - G1]`
  - Secondary environmental floor noise traps (cracked bones/chains tiles) and decorative crypt furniture sprites will be cut first if G2 prototyping takes longer than estimated, preserving 100% of the core torch, spike, and stalker loop.

---

## 10. Walkthrough of a Valid Play Session

To make a complete play session concretely understandable: `[PROPOSED - G1]`

1. **Turns 1–8 (Entry & First Ember):** The player spawns in Room 1 with `Torch #1` lit (`15/15 Fuel`) and `2 Iron Spikes`. They advance North through Room 2 and East into Corridor 3. On Turn 10, `Torch #1` hits `3/15 Fuel`.
2. **Turns 9–14 (Attracting the Stalker):** On Turn 13, `Torch #1` expires at the junction of Room 4, dropping a **Smoldering Ember** (`Heat Radius: 5 tiles`). The Blind Stalker (`4 tiles North`) detects the ember inside its 5-tile sensory filter and steps South toward Room 4. The player sees red footstep ripples `(( ! ))` from the North and hears a low thud.
3. **Turns 15–18 (First Spike & Acoustic Trade-off):** Rather than lighting `Torch #2` immediately, the player steps through the South doorway of Room 4 and hammers **Iron Spike #1** (`Spikes: 2 -> 1`) to seal the North doorway. The hammer strike emits a `5-tile` acoustic wave (`(( !!! ))`), pulling the Stalker right up to the sealed door, where it slams harmlessly against the iron spike (`[DOOR HELD!]`).
4. **Turns 19–32 (The "Last Spike" Climax):** Exploring Rooms 5–7 with `Torch #2`, the player hears the Stalker rerouting around the East corridor loop along their own cleared path. Reaching the threshold of Room 8 (an unlit room with `Torch #2` now expired and `0 Torches` left), the player hears footsteps `2 tiles` behind them. The player spends their **last Iron Spike (`Spikes: 1 -> 0`)** to seal the Room 8 threshold behind them and steps into the pitch-black room, feeling along the East wall (`1-tile touch visibility`) until discovering the glowing **Exit Stairs (`>`)** in Room 9 on Turn 38 (`VICTORY`).

---

## 11. References & Asset Attribution

| Reference / Asset | Creator / Source | What We Borrow or Modify | License & Attribution Terms |
|---|---|---|---|
| ***Darkest Dungeon*** | Red Hook Studios (2016) | Borrow step-based torchlight decay during corridor traversal; modify the consequence so expired torches drop as physical heat beacons on the floor rather than stat debuffs in squad combat. | Conceptual mechanic reference only; clean-room implementation, zero copyrighted code or assets used. |
| ***Alien: Isolation*** | Creative Assembly (2014) | Borrow sensor-driven hunter behavior that responds to player-created noise/light; adapt from real-time 3D into a discrete 2D turn-based 5-tile Manhattan filter. | Conceptual mechanic reference only; clean-room implementation. |
| ***Brogue*** | Brian Walker (2009) | Borrow readable tile-based field-of-view (FoV) lighting and doorway-blocking consumables; adapt into permanent acoustic iron spikes. | Conceptual mechanic reference only; clean-room implementation. |
| **1-Bit Pack (Tileset)** | Kenney Vleugels (`kenney.nl/assets/1-bit-pack`) | Use 16x16 monochrome stone wall, doorway, stairs, torch, and character glyphs; recolored dynamically in-engine. | **CC0 1.0 Universal (Public Domain)** — no copyright restrictions; credited in `README.md` and `docs/GDD.md`. |
| **Procedural Retro SFX** | `JSFXR` (`sfxr.me`) | Synthesize 8-bit footsteps, hammer clangs, and torch crackle Web Audio buffers. | **CC0 / MIT Open Output** — free for academic and commercial distribution. |

---

## 12. Marked Open Questions (To Investigate in Gate 2 Prototype)

- **`[OPEN QUESTION - OQ1]` (Sensory Radius Balance):** Does a strict `5-tile Manhattan radius` give the player enough reaction time when their lit torch only reveals `3 tiles` ahead, or should directional footstep cues start appearing at `6 tiles` while the Stalker's actual detection stays locked at `5 tiles`? *(Test in G2 Prototype Playtest).*
- **`[OPEN QUESTION - OQ2]` (Ember Duration vs. Corridor Length):** Should dropped Smoldering Embers burn for `6 turns` or `4 turns` on a `20x20` map so the Stalker is drawn into cleared rooms without permanently camping a single junction? *(Test via G2 parameter sweep).*
- **`[OPEN QUESTION - OQ3]` (Voluntary Torch Drop Recovery):** If a player voluntarily extinguishes a torch with `>5 fuel` remaining to hide in the dark, should they be able to pick that torch back up if they return to the tile, or is it permanently sacrificed as a decoy ember? *(Evaluate during G2 external playtest).*
- **`[OPEN QUESTION - OQ4]` (Agent vs. Static Baseline Readability):** In blind A/B testing against the static spawn baseline, do players immediately understand *why* the Stalker found them after hammering a spike, or do we need an explicit expanding red 5-tile ring animation on the grid when a spike is hammered? *(Primary G2 Playtest Question).*