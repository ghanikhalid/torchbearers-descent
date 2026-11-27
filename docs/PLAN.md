# Torchbearer’s Descent — Initial Project Plan & Risk Register

## Changes since G1 (November 27, 2026)

The G3 scope lock, the task list through Gold, the weekly PPP, and the updated Risk Register are in `docs/SCOPE_LOCK.md`. That file is the Final project plan proposed at this review. The tracker is GitHub issue "G3 scope lock", not Asana and not Notion. The issue body holds the tasks, the weekly PPP, and the risk register, with the same fields: owner role, acceptance criteria, due date, and dependency. Nothing had been migrated, and the current course note allows GitHub Issues when they carry those fields.

Risk ratings changed from the G1 profile because of evidence, not because the calendar moved:

- Technology moves from High to Medium. `npm run test:fallback` aborts a hung call and still steps toward the ember. The November 27 keyed report, `logs/eval_reports/g2_live_eval.json`, accepted three stimulus actions from `gemini-3.5-flash-lite` (p95 770 ms, cost $0.00074) and skipped the call when nothing was in range. A stall no longer depends on an unbuilt filter. The rating stays Medium because that is one short run, not the recording.
- Genre / Mechanics stays High. No player outside the course has yet spent a spike. A developer walkthrough can win the proof corridor. That does not test the hypothesis.
- Timeline stays Medium. Gold is December 5. The lock cuts rooms 7–9. If the December 2 Alpha check cannot show both a win and a capture on the six-room map, Gold ships the four-room proof floor.

The sections below are the Gate 1 plan.

- **Document Version:** Update for the combined review. The Final baseline is `docs/SCOPE_LOCK.md`.
- **Date:** November 27, 2026
- **Accountable Owner:** Abdul Ghani Khalid (Producer Role; retaining Executive Producer & Creative Director authority)
- **Gate Approver:** Instructor
- **Coordination Tooling:** GitHub Issues in this repository. See `docs/SCOPE_LOCK.md`.

---

## 1. Course Gate & Milestone Schedule (G1 – G5)

Per the GDF Reader (Sections 3.1 and 5.8) and course schedule, below is the project gate timeline and commitment sequence. Note that **Gate 2 (Prototype)** and **Gate 3 (Production)** share a combined course review while answering separate decision questions:

| Gate / Milestone | Target Window / Date | Core Decision Question / Milestone State | Key Deliverables & Evidence | Status |
|---|---|---|---|---|
| **First Pitch Round** | Mon, Nov 9, 2026 | Initial 60-second concept check & peer/instructor notes. | 60-second pitch; received note to cut multi-character squad combat. | **COMPLETED** |
| **G1: Concept Gate** | **Post:** Sun, Nov 15, 2026<br>**Review:** Mon, Nov 16, 2026<br>**Decision:** Tue, Nov 17, 2026<br>**Replies:** Thu, Nov 19, 2026 | *Is this idea clear and achievable enough to justify prototype work?* | 3–5 min Recording, Pitch Deck, Initial `GDD.md`, Initial `CONFIG.md`, Initial `PLAN.md` & Risk Profile, 2 Braintrust replies. | **CURRENT GATE** |
| **G2: Prototype Gate** *(Combined Review with G3)* | **Target:** Week of Nov 23, 2026 *(Per Syllabus Calendar)* | *Does the core experience (including the bounded Blind Stalker agent) have enough support to develop further?* | First Playable build + recording, working 5-tile agent + deterministic fallback, Initial Playtest Log (at least 1 external player A/B test), Update `GDD.md` & `CONFIG.md`, Update Plan & Risk Register in Asana. | **UPCOMING (Next Commitment)** |
| **G3: Production Gate** *(Combined Review with G2)* | **Target:** Week of Nov 23, 2026 *(Per Syllabus Calendar)* | *Can the agreed game be completed with the time and resources remaining?* | **Final Project Plan (Scope Lock Baseline)** in Asana, explicit exclusions & fallback triggers, Update `GDD.md`, `CONFIG.md`, and Risk Register. | **UPCOMING** |
| **Production Milestone: Alpha** | **Target:** Early Dec 2026 *(Inside Production Phase)* | All agreed features (grid, torch decay, iron spikes, Blind Stalker, exit stairs) implemented and integrated sufficiently to exercise end-to-end. | Runnable Alpha build tag; QA log of incomplete content, defects, and balance gaps. | **PLANNED** |
| **Production Milestone: Beta** | **Target:** Mid Dec 2026 *(Inside Production Phase)* | Planned release content (`20x20` 9-room crypt floor, audio/visual cues) complete and locked; focus shifts to verification, usability, balance, and polish. | Locked Beta build tag; external playtest of revised encounter; live evaluation harness run. | **PLANNED** |
| **G4: Final / Pre-Launch Review (Gold / RTM)** | **Target:** Late Dec 2026 *(Per Syllabus Calendar)* | *Is this specific Gold candidate build ready for release or showcase?* | **Gold Candidate Build (`v1.0.0-gold` tag)** & recording, **Final `GDD.md` & `CONFIG.md`**, evaluation harness results, Update Playtest Log (>= 2 external players total), verified bug fixes, reproducible release instructions. | **PLANNED** |
| **G5: Retrospective / Closure & Finals** | **Target:** Finals Period *(Per Syllabus Calendar)* | *What happened, what was learned, and is the project ready to archive?* | Final Game & Project Archive, **Final Playtest Log**, **Six-Part After-Action Review (AAR)**, 3 Classmate Build Playtests, Engineering & Design Retrospective. | **PLANNED** |

---

## 2. Work-Cycle Plan: Gate 1 to Gate 2 (Prototype Sprint)

### 2.1 Work-Cycle Goal (GDF Section 5.5)
> **Goal:** By **Gate 2 Review**, an external playtester will be able to **navigate the interconnected 9-room crypt grid, ration torches that drop smoldering embers, and seal doorways with iron spikes while evading the 5-tile bounded Blind Stalker agent**, and we will know **whether tracking discarded torches and hammer vibrations creates stronger tactical dread and deliberate door-spiking behavior than static monster spawns (OQ4)**.

### 2.2 First Tasks Through Gate 2

| Task ID & Outcome | Student Owner & Delegated GDF Role | Dependencies | Estimate | Acceptance Criteria (Inspectable Target) | Planned PR / Test Evidence |
|---|---|---|---|---|---|
| **T1: Asana Workspace & Repo Scaffolding** | **Owner:** Student<br>**Delegated:** `Producer` & `Tech Lead` | Gate 1 Submission | `2 hrs` (Nov 16) | 1. Vite + TypeScript + HTML5 Canvas repo compiles cleanly (`npm run build`).<br>2. All G1 tasks, Risk Register items, and G2/G3 gate tasks migrated into Asana with owners and dates. | GitHub PR `#1` (`ci-verify.yml` green) + Asana project link. |
| **T2: Core 2D Grid, Torch Fuel & Iron Spike Mechanics** | **Owner:** Student<br>**Delegated:** `Tech Lead` & `Design Lead` | `T1` | `5 hrs` (Nov 17–18) | 1. `20x20` 9-room crypt map loads from JSON with >= 2 unspiked routes to Exit Stairs (`>`).<br>2. Moving decrements torch fuel (`-1/turn`) and spawns a `6-turn` Smoldering Ember at `0` fuel or manual extinguish (`E`).<br>3. Pressing `Space + Dir` consumes 1 Iron Spike, permanently locks the doorway (`SPIKED_DOOR`), and emits a `5-tile` acoustic event. | GitHub PR `#2` + passing `npm run test:unit` (`tests/engine/rules.test.ts`). |
| **T3: 5-Tile Sensory Filter & Deterministic Fallback** | **Owner:** Student<br>**Delegated:** `Tech Lead` & `QA` | `T2` | `4 hrs` (Nov 18–19) | 1. `sensoryFilter.getBoundedPayload()` strips all coordinates outside `<= 5 Manhattan tiles` and never includes silent `player.x/y` or inventory.<br>2. `fallbackStalker.ts` computes a valid 1-tile orthogonal step toward the highest-priority stimulus (`Hammer > Torch > Ember`) in `< 5 ms`.<br>3. Static Spawn mode (`STATIC_BASELINE`) toggleable via config flag. | GitHub PR `#3` + 100% pass on `npm run test:boundary` (100 random seeds, 0 leaks). |
| **T4: Live Blind Stalker LLM Integration & Guardrails** | **Owner:** Student<br>**Delegated:** `Tech Lead` & `QA` | `T3` | `4 hrs` (Nov 19–20) | 1. `stalkerController.ts` queries `gpt-4o-mini` / `gemini-2.5-flash` strictly on turns with active `<= 5-tile` stimuli using `submit_stalker_turn` JSON schema.<br>2. `AbortController` enforces hard `1,200 ms` timeout, seamlessly triggering `fallbackStalker.ts` and logging `fallback_triggered: true`.<br>3. Session token counter enforces `$0.02` hard cap. | GitHub PR `#4` + passing `npm run test:fallback` (forced `1,500 ms` timeout test). |
| **T5: 8-Bit Readability, Directional Footstep UI & Audio** | **Owner:** Student<br>**Delegated:** `Art Lead` & `Narrative/Audio` | `T2, T4` | `3 hrs` (Nov 20–21) | 1. Lit `3-tile` amber FoV, dim memory fog, and Smoldering Ember turn counters render clearly.<br>2. Directional footstep ripples (`(( ! ))` to `(( !!! ))`) and `JSFXR` distance-scaled audio cues trigger accurately at `1–5 tiles`.<br>3. Expanding red `5-tile` ring flashes when hammering an Iron Spike. | GitHub PR `#5` + completed GDF Sec 5.3 Art Direction check. |
| **T6: Budgeted Live Evaluation & External Playtest (G2/G3)** | **Owner:** Student<br>**Delegated:** `QA`, `BI`, `Design Lead` & `Publishing` | `T4, T5` | `4 hrs` (Nov 21–22) | 1. `npm run eval:stalker` completes 10 scenario trials within `<= 600 ms` p95 latency and `<= $0.005/session` cost.<br>2. At least 1 external playtester completes blind A/B runs (`LIVE_AGENT` vs `STATIC_BASELINE`), recorded in `docs/PLAYTEST_LOG.md`.<br>3. Update `GDD.md`, `CONFIG.md`, Asana Final Plan (G3), and G2/G3 video recording completed. | `logs/eval_reports/g2_live_eval.json` + Initial `PLAYTEST_LOG.md` + G2/G3 submission. |

---

## 3. Six-Dimension Risk Profile & Compounding Cause Analysis

### 3.1 Six-Dimension Risk Profile Summary (GDF Section 3.5)

| Dimension | G1 Rating | Evidence & Basis for Rating |
|---|---|---|
| **1. IP / Concept** | **LOW** | Mechanics are clean-room implementations inspired by *Darkest Dungeon*, *Alien: Isolation*, and *Brogue*. All visual/audio assets (`Kenney 1-Bit Pack`, `JSFXR`) are CC0 Public Domain. Multi-character squad combat was cut after the Nov 9 pitch feedback. |
| **2. Business / Audience** | **LOW** | Clear target player (tactical dungeon-crawler fans) with an observable playtest behavior hypothesis (using the last iron spike before entering an unlit room). Classmates in the course cohort are readily available for G2 and G4 external playtests. |
| **3. Team** | **LOW** | Solo human Executive Producer / Creative Director supported by 8 configured GDF production role agents (`.claude/skills/`) with strict human review boundaries and deterministic automated tests. |
| **4. Timeline** | **MEDIUM** | Compressed half-semester calendar to the combined G2/G3 review. Mitigated early by cutting combat and procedural generation, locking scope to a single `20x20` 9-room floor, and defining clear first-to-cut buffers. |
| **5. Technology** | **HIGH** | **Largest Technical Uncertainty:** Live LLM API calls during turn resolution carry unverified p95 latency spikes (`> 1,200 ms`) and potential context leakage if the 5-tile filter fails to strip global coordinates. |
| **6. Genre / Mechanics** | **HIGH** | **Largest Design Uncertainty:** Because combat is removed entirely, survival tension depends 100% on the tuning of the `5-tile` hearing radius, torch fuel (`15 turns`), and spike count (`2 + 1`). If poorly tuned, the stalker will feel either inescapable or passive. |

### 3.2 Shared / Compounding Cause Analysis
Our two **HIGH** ratings (**Technology** and **Genre / Mechanics**) **share a single compounding root cause**: both depend directly on the **unproven 5-tile sensory boundary and turn-response loop of the Blind Stalker agent**.
- *Why they compound:* If the technical sensory filter leaks coordinates beyond 5 tiles or if API latency stalls turn resolution (`Technology`), the player cannot judge stalker distance rhythmically, which invalidates our ability to test and balance the torch-rationing and door-spiking evasion loop (`Genre / Mechanics`).
- *Unified Response:* Task `T3` builds and verifies the deterministic 5-tile filter and acoustic A* fallback *before* wiring the live LLM in `T4`, guaranteeing a playable, latency-free baseline to tune mechanics even if live API latency fluctuates.

---

## 4. Initial Risk Register (GDF Section 5.4)

| Risk ID & Statement (`If... then...`) | Evidence or Trigger | Impact & Likelihood | Responsible Role | Mitigation (Reduce Likelihood/Impact) | Contingency (Concrete Action if Triggered) | Status & Next Check |
|---|---|---|---|---|---|---|
| **R1 (Tech - HIGH):** *If* live LLM turn calls exceed `1,200 ms` or time out in `> 15%` of turns by Task `T4`, *then* turn-based grid pacing will stall and disrupt player dread. | Detected via `npm run eval:stalker` p95 latency telemetry and `fallback_triggered` rate in `logs/session_traces/`. | **Impact:** High<br>**Likelihood:** Medium<br>**Overall:** **HIGH** | `Tech Lead` (Owner: Student) | 1. Query LLM **only** when a stimulus is inside the `5-tile` filter (`~15–20 turns/session`).<br>2. Use compact `250-token` input and strict `80-token` JSON schema on `gpt-4o-mini` / `gemini-2.5-flash`. | Trigger `AbortController` at `1,200 ms` to execute deterministic `fallbackStalker.ts` (`< 5 ms`). If live API fails `> 25%` of trials at G2, switch default mode to hybrid cached/deterministic evaluation. | `OPEN` — Check at Task `T4` (Nov 20). |
| **R2 (Tech - HIGH):** *If* `sensoryFilter.ts` leaks hidden world state (silent player coordinates or out-of-range rooms) to the agent prompt by Task `T3`, *then* the Blind Stalker will cheat and invalidate the agent hypothesis. | Detected if any of the 100 randomized seed assertions in `npm run test:boundary` fail. | **Impact:** High<br>**Likelihood:** Medium<br>**Overall:** **HIGH** | `Tech Lead` & `QA` (Owner: Student) | Construct an explicit whitelist DTO (`BoundedSensoryPayload`) in `sensoryFilter.ts` that never receives the raw `player` or `map` references, only pre-filtered relative vectors (`distance <= 5`). | Block PR merge via CI (`ci-verify.yml`) until `test:boundary` reaches 100% pass rate; strip memory buffer to `1 turn` if historical traces leak coordinates. | `OPEN` — Check at Task `T3` (Nov 19). |
| **R3 (Mechanics - HIGH):** *If* external playtesters at Gate 2 die in `< 15 turns` (stalker too aggressive) or never use an Iron Spike (stalker too passive), *then* the core evasion loop fails to support our motivation hypothesis. | Observed during Task `T6` external playtest sessions (`docs/PLAYTEST_LOG.md`) and trace logs. | **Impact:** High<br>**Likelihood:** High<br>**Overall:** **HIGH** | `Design Lead` & `BI` (Owner: Student) | Externalize all tuning variables (`stalker_sensory_radius`, `torch_fuel`, `ember_duration`, `starting_spikes`) into `config/balance.json` and add visual `5-tile` hammer shockwave rings so players understand stalker attraction. | Adjust `stalker_sensory_radius` (`4` vs `5` tiles) or `ember_duration` (`4` vs `6` turns) between playtest trials; if players still do not spike doors, place a mandatory narrow bottleneck corridor in Zone 2. | `OPEN` — Check at Task `T6` (Nov 21–22). |
| **R4 (Mechanics - MEDIUM):** *If* a player spikes doorways in a sequence that seals off all possible routes to the Exit Stairs (`>`), *then* the session soft-locks into an unwinnable state. | Detected via automated graph-reachability check after every `SPIKED_DOOR` action. | **Impact:** Medium<br>**Likelihood:**Medium<br>**Overall:** **MEDIUM** | `Design Lead` & `Tech Lead` (Owner: Student) | Design the 9-room crypt with 3 redundant corridor loops and cap total obtainable Iron Spikes at `3` (`2 start + 1 pickup`). | Run a BFS reachability check (`isExitReachable()`) whenever a door is spiked; if `false`, immediately display `[ALL PATHS TO EXIT SEALED — PRESS 'R' TO RESTART RUN]`. | `OPEN` — Check at Task `T2` (Nov 18). |
| **R5 (Timeline - MEDIUM):** *If* building the live LLM harness and UI polish exceeds our `22-hour` sprint capacity before the G2/G3 review, *then* external playtesting time will be compressed. | Detected during mid-sprint PPP check on Friday, Nov 20 if Tasks `T1–T4` are not complete. | **Impact:** High<br>**Likelihood:** Low<br>**Overall:** **MEDIUM** | `Producer` (Owner: Student) | Cut squad combat and procedural rooms upfront at G1; use existing CC0 `Kenney 1-Bit` tiles and `JSFXR` audio presets. | Execute **First-to-Cut Buffer** immediately on Nov 20: drop secondary floor noise hazards (cracked tiles/chains) and decorative props to protect Task `T6` external playtesting. | `OPEN` — Check on Fri, Nov 20. |

---

## 5. Initial Weekly PPP (Progress / Plans / Problems) & Scope Changes

### 5.1 Scope Changes Log (Since Nov 9 First Pitch Round)
- **Change Recorded (Nov 9 -> Nov 15, 2026):** Cut multi-character squad combat and party management completely; narrowed scope to single-character turn-based torch rationing, iron door spiking, and evasion against a single 5-tile Blind Stalker agent on 1 crypt floor.
- **Reason:** First Pitch Round feedback warned that multi-character squad combat was too complex to implement and balance in half a semester.
- **Effect on Capacity & Quality:** Freed ~40% of engineering and balance capacity to focus on the 5-tile sensory filter, deterministic fallback, and A/B playtest verification.
- **Approval:** Adopted by Student (Creative Director / Executive Producer) for Gate 1 approval by Instructor.

### 5.2 Weekly PPP — Week 1 (Gate 1 Submission: Nov 15, 2026)
- **Progress (Completed Outcomes):**
  - Revised core concept and cut squad combat based on Nov 9 pitch feedback.
  - Completed interactive 8-bit NES Gate 1 Pitch Deck (`deck/index.html`) and recorded 3–5 minute pitch presentation.
  - Authored Initial Game Design Document (`docs/GDD.md`), Initial Agent Configuration Document (`docs/CONFIG.md`) with 8-role coverage map, and Initial Project Plan & Risk Register (`docs/PLAN.md`).
- **Plans (Next Outcomes Through Gate 2):**
  - Migrate task board and Risk Register into Asana (`T1`).
  - Implement `20x20` grid engine, torch ember decay, and iron door spikes (`T2`).
  - Implement and test the `5-tile` sensory boundary filter and deterministic acoustic A* fallback (`T3`), followed by live LLM integration (`T4`).
  - Complete visual/audio distance cues (`T5`) and run budgeted live evaluation + external player A/B playtest (`T6`).
- **Problems / Blockers & Decisions Needed:**
  - *Current Blocker:* None for Gate 1 submission.
  - *Decision Needed:* Requesting **Gate 1 Approval (Greenlight)** from Instructor on Monday, Nov 16 / Tuesday, Nov 17 to authorize Gate 2 prototype development.