# Torchbearer’s Descent — Agent Configuration Document

## Changes since G1 (November 27, 2026)

Game agent position: in the game.

The Blind Stalker is still the in-game agent. The executable manifest is `agents/stalker_agent/manifest.json` at config `0.2.0-g2`. The live call is `src/agents/llm.ts`. The browser posts the bounded payload to `/api/stalker-turn` on the Vite server. The key stays in `GEMINI_API_KEY` in an untracked `.env` and never enters the client bundle. The model is `gemini-3.5-flash-lite`. That model ignores temperature, so the call does not send one. Output is capped at 256 tokens so a minimal thought plus the JSON decision both fit.

What the prototype confirmed:

- `getBoundedPayload` does not receive the player or the inventory. `npm run test:boundary` covers a silent far player, a 5-tile ember, a 6-tile ember, and 100 random far layouts.
- The model is called only when a hammer, a lit torch, or an ember is inside 5 tiles. A silent far player costs $0 and does not call the model.
- A hung call is aborted. The default limit is 1200 ms. On failure the acoustic fallback steps toward the strongest in-range stimulus and the turn completes. `npm run test:fallback` covers timeout, an illegal step, a forced timeout, and the no-stimulus skip.
- The committed live report is `logs/eval_reports/g2_live_eval.json`, generated November 27, 2026. `gemini-3.5-flash-lite` accepted three stimulus trials: step east toward an ember (727 ms), step east toward a hammer (675 ms), and step west away from a spiked door (770 ms). The silent trial did not call the model. p50 675 ms, p95 770 ms, estimated cost $0.00074. The failures list is empty for this run. An earlier no-key run is not in this file.
- A non-ok model response returns the API status and a short detail. The playfield corner then reads FALLBACK plus that reason. A network failure reads as `network` rather than a blank `request_failed`. The key string is stripped before that text is logged or returned.

The production team is two agents, not the eight skills proposed at G1. The lighter rule is the current one. The coverage map is `agent-team/coverage-map.md`.

The sections below are the Gate 1 configuration. Where they disagree with this section, this section is the running configuration.

- **Document Version:** Update (`0.2.0-g2`, November 27, 2026). The Gate 1 body is retained below.
- **Date:** November 15, 2026
- **Accountable Owner:** Student (Tech Lead & Design Lead Roles; retaining Executive Producer & Creative Director approval)
- **Gate Approver:** Instructor
- **Implementation Status Legend:**
  - `[PROPOSED - G1]`: Specified for Gate 1 review; scheduled for Gate 2 implementation.
  - `[IMPLEMENTED]`: Executable in repository (Targeted for Gate 2).
  - `[VERIFIED]`: Confirmed via deterministic test suite and live budgeted evaluation (Targeted for Gate 2–Gate 4).
  - `[OPEN QUESTION]`: Configuration/engineering question to resolve during Gate 2 prototyping.

---

## 1. Architecture Overview: In-Game vs. Production Agents

We maintain a strict separation between our **In-Game Agent** (which operates inside the runtime turn loop under a restricted sensory window) and our **Production Role Agents** (which assist during development under human oversight):

1. **In-Game Agent (`blind_stalker_v1`):** A sensor-bounded tactical hunter that receives only thermal and acoustic stimuli within a `5-tile Manhattan radius` and returns a single validated grid action per turn. `[PROPOSED - G1]`
2. **Production Agent Team (8 GDF Roles):** Task-scoped Claude Code / Cursor skills and prompt configurations covering all eight GDF responsibilities (`Producer`, `Design Lead`, `Tech Lead`, `Art Lead`, `Narrative & Audio`, `QA`, `BI`, `Publishing & Release`). Every production agent output requires human review before merge or gate submission. `[PROPOSED - G1]`

---

## 2. In-Game Agent Configuration: The Blind Stalker (`blind_stalker_v1`)

### 2.1 Purpose & Design Hypothesis `[PROPOSED - G1]`
- **Purpose:** Repopulate cleared corridors and hunt the player by tracking discarded torch embers, active torch heat, and iron spike hammer vibrations within a strict `5-tile` perception radius.
- **Design Hypothesis:** Compared to a scripted baseline of static monster spawns (`agentMode: "STATIC_BASELINE"`), a bounded stalker agent that tracks the player's own discarded torches and door spikes creates sustained paranoia that cleared paths are no longer safe.

### 2.2 World State vs. Agent Knowledge Boundary `[PROPOSED - G1]`

Before any context is passed to the Blind Stalker agent, the engine's deterministic **Sensory Boundary Filter (`src/engine/sensoryFilter.ts`)** strips all global state and constructs a bounded payload:

| Data Category | Full Engine World State (Hidden Truth) | Passed to Blind Stalker Agent (`<= 5 Tiles` Only) |
|---|---|---|
| **Map Geometry** | Complete `20x20` dungeon layout, all rooms, and Exit Stairs (`>`) coordinates. | Only adjacent passable/blocked tiles `(N/S/E/W)` around the Stalker's current tile, plus local corridor vectors within `5 tiles`. |
| **Player Location** | Exact `(player.x, player.y)` at all times, even when silent and unlit. | **NEVER PASSED DIRECTLY.** Only revealed as a stimulus coordinate if the player is holding a lit torch (`heat`) or hammers a spike (`sound`) within `<= 5 Manhattan tiles` of the Stalker. |
| **Player Inventory** | Remaining torches, remaining fuel count, and remaining iron spikes. | **NEVER PASSED.** The agent cannot see how many spikes or torches the player has left. |
| **Discarded Torches** | All Smoldering Embers across the entire floor and their exact remaining durations. | Only Smoldering Embers located within `<= 5 Manhattan tiles` of the Stalker (`stimulus_type: "EMBER_HEAT"`, relative vector, distance `1–5`). |
| **Spiked Doors** | All `SPIKED_DOOR` coordinates across the entire map. | Only `SPIKED_DOOR` states on tiles directly adjacent to the Stalker or where a hammer strike just occurred within `<= 5 tiles`. |

### 2.3 Named Context Sources & Memory Policy `[PROPOSED - G1]`
- **Named Context Sources:**
  1. `sensoryFilter.getBoundedPayload(worldState, stalkerId)`: Live turn-by-turn JSON perception snapshot (`<= 5 tiles`).
  2. `stalkerMemory.getShortTermTrace()`: Bounded rolling buffer of the last `3 stimuli` detected by the stalker.
- **Memory Policy:**
  - **Short-Term Episode Buffer:** Retains only the last `3 turns` of detected stimuli (`[{turn, stimulus_type, relative_direction, distance}]`) so the stalker can continue investigating the last heard hammer strike or ember for up to 3 turns after it fades.
  - **Session Reset:** Memory is wiped completely on New Game / Game Over (`zero cross-session persistence`).

### 2.4 Tools, Function-Calling Interface & Prohibited Actions `[PROPOSED - G1]`
- **Executable Artifact Location:** `agents/stalker_agent/manifest.json` and `src/agents/stalkerController.ts`
- **Permitted Tool / Function Call (`submit_stalker_turn`):**
  The agent must invoke the structured function schema `submit_stalker_turn` with:
  ```json
  {
    "action": "STEP_NORTH | STEP_SOUTH | STEP_EAST | STEP_WEST | TEST_SPIKED_DOOR | HOLD_LISTEN",
    "target_stimulus": "HAMMER_VIBRATION | ACTIVE_TORCH_HEAT | EMBER_HEAT | CLEARED_CORRIDOR_PATROL | NONE",
    "acoustic_cue": "HEAVY_STRIDE | CAUTIOUS_STALK | DOOR_SLAM | SILENT_LISTEN",
    "reasoning_trace": "Short 1-sentence tactical rationale (logged for QA/BI only, hidden from player)"
  }
  ```
- **Permissions:** Read-only access to the filtered `SensoryPayload` JSON; write access restricted solely to returning the `submit_stalker_turn` structured object to the Engine Rule Validator.
- **Prohibited Actions:**
  1. Cannot query or inspect global `worldState`, `player` object, or DOM/Canvas state.
  2. Cannot move more than `1 orthogonal tile` per turn or move diagonally.
  3. Cannot pass through `WALL` or `SPIKED_DOOR` tiles (blocked by `src/engine/validator.ts`).
  4. Cannot emit free-form text or chat messages to the player UI.

### 2.5 Model, Settings & System Prompt `[PROPOSED - G1]`
- **Primary Model:** `gpt-4o-mini` (or `gemini-2.5-flash` via unified adapter in `src/agents/llmClient.ts`).
- **Model Settings:**
  - `temperature`: `0.2` (low variance for tactical consistency and reproducible QA debugging)
  - `max_tokens`: `80`
  - `response_format`: `{ "type": "json_schema", "strict": true }`
- **System Instructions (`agents/stalker_agent/system_prompt.md`):**
  ```text
  You are the Blind Stalker in Torchbearer's Descent, a sightless hunter navigating a pitch-black crypt.
  You perceive ONLY thermal and acoustic stimuli within a 5-tile Manhattan radius provided in the JSON payload.
  RULES:
  1. Prioritize stimuli in this order unless blocked by a SPIKED_DOOR:
     (a) HAMMER_VIBRATION (High acoustic alert)
     (b) ACTIVE_TORCH_HEAT (Live prey illumination)
     (c) EMBER_HEAT (Discarded torch breadcrumb trail)
     (d) CLEARED_CORRIDOR_PATROL (Move toward previously warmed corridors)
  2. Never select a direction listed in `blocked_directions` (WALL or SPIKED_DOOR).
  3. If a HAMMER_VIBRATION occurred on an adjacent SPIKED_DOOR, you may select `TEST_SPIKED_DOOR` once to slam against the barrier (`acoustic_cue: "DOOR_SLAM"`), then reroute along an open orthogonal direction on the next turn.
  4. Output strictly via the `submit_stalker_turn` JSON schema.
  ```

### 2.6 Timeout, Retry, Spending Limits & Budgets `[PROPOSED - G1]`

| Parameter | Limit / Threshold | Basis & Enforcement Mechanism |
|---|---|---|
| **Target Turn Latency (p95)** | `<= 600 ms` | Turn-based grid navigation feels responsive under `0.6s`. Enforced by firing LLM calls **only** when a stimulus is inside the 5-tile radius (`~15–20 turns` per 50-turn session). |
| **Hard Timeout Limit** | `1,200 ms` (`1.2s`) | `AbortController` cancels the HTTP request at `1,200 ms` and immediately executes the Deterministic Acoustic A* Fallback within `< 5 ms`. |
| **Retry Policy** | `0 retries` on live turn (`Fail-Fast`) | Retrying during a turn would breach the `1.2s` latency ceiling; failed/timed-out turns immediately use the deterministic fallback and log the event. |
| **Session Cost Budget** | `<= $0.005` (`0.5 cents` / 50-turn session) | Basis: `20 stimulus turns x ~300 tokens (250 in / 50 out) = 6,000 tokens/session` (`~$0.002–$0.004` on `gpt-4o-mini` / `gemini-2.5-flash`). |
| **Hard Spending Caps** | `$0.02 / session` & `$5.00 / project` | Token counter in `llmClient.ts` automatically flips `agentMode` to `"DETERMINISTIC_FALLBACK"` if a session exceeds `25,000 tokens` or `$0.02`. |

### 2.7 Failure Modes, Deterministic Fallback, Logging & Human Override `[PROPOSED - G1]`
- **Failure Modes Handled:**
  1. *API Timeout (`> 1,200 ms`) or Network Disconnect.*
  2. *Invalid Move Proposal* (e.g., attempting to step into a `WALL` or `SPIKED_DOOR`).
  3. *Malformed JSON / Schema Validation Error.*
  4. *Rate Limit (`HTTP 429`) or Budget Cap Reached.*
- **Deterministic Fallback (`src/engine/fallbackStalker.ts`):**
  When any failure mode triggers (or when the stalker has zero stimuli within 5 tiles), the engine executes a deterministic **Bounded Acoustic A* Routine**:
  - Selects the highest-priority stimulus within `<= 5 Manhattan tiles` (`Hammer > Lit Torch > Dropped Ember`).
  - Computes the shortest unspiked orthogonal step (`N/S/E/W`) within the 5-tile local subgraph.
  - Preserves turn state seamlessly and records `fallback_triggered: true` and `fallback_reason` in the session trace.
- **Logging & Trace Format (`logs/session_traces/`):**
  Every turn logs a JSONL record containing: `turn_id, world_hash, bounded_sensory_payload, agent_raw_response, validator_passed, fallback_triggered, latency_ms, tokens_used, estimated_cost_usd`.
- **Human Override Controls (Developer / QA Debug Panel):**
  Pressing `Backtick (~)` in debug builds opens the Inspector where a human tester can switch between `"LIVE_AGENT"`, `"DETERMINISTIC_FALLBACK"`, and `"STATIC_BASELINE"` in real time, inspect the 5-tile filter payload, or force a simulated timeout (`Force 1500ms Timeout`).

---

## 3. Common Executable Extension Artifact Manifest

To satisfy the course requirement that at least one agent ships as an executable extension artifact with a common manifest, the Blind Stalker ships as an executable tool/skill bundle at `agents/stalker_agent/manifest.json`: `[PROPOSED - G1]`

```json
{
  "manifest_version": "1.0.0",
  "config_version": "0.1.0-G1",
  "agent_id": "blind_stalker_v1",
  "name": "Torchbearer Blind Stalker Tactical Agent",
  "role_type": "in_game_agent",
  "owner": "Student (Tech Lead / Design Lead)",
  "purpose": "Sensor-bounded hunter that tracks discarded torch embers and door-spike vibrations within a strict 5-tile Manhattan radius.",
  "entrypoint": "src/agents/stalkerController.ts",
  "system_prompt_path": "agents/stalker_agent/system_prompt.md",
  "schema_path": "agents/stalker_agent/turn_schema.json",
  "fallback_entrypoint": "src/engine/fallbackStalker.ts",
  "context_sources": [
    "src/engine/sensoryFilter.ts#getBoundedPayload",
    "src/agents/stalkerMemory.ts#getShortTermTrace"
  ],
  "permissions": {
    "allowed_tools": ["submit_stalker_turn"],
    "prohibited_actions": [
      "read_full_world_state",
      "read_silent_player_coordinates",
      "read_player_inventory",
      "bypass_spiked_door",
      "multi_tile_movement"
    ]
  },
  "limits": {
    "target_latency_p95_ms": 600,
    "hard_timeout_ms": 1200,
    "max_retries": 0,
    "session_budget_usd": 0.005,
    "hard_session_cap_usd": 0.02
  },
  "evaluation": {
    "deterministic_suite": "npm run test:boundary",
    "live_evaluation_suite": "npm run eval:stalker"
  }
}
```

---

## 4. Production Agent Team: Full 8-Role Coverage Map

As Executive Producer and Creative Director, I delegate specialized development tasks across all eight GDF roles using configured repository skills (`.claude/skills/` and `.cursor/rules/`), while retaining human approval over every scope decision, design change, and gate submission: `[PROPOSED - G1]`

| GDF Role | Executable Artifact Location | Purpose | Named Context Sources | Tools & Permissions | Typical Outputs | Recipient & Handoff | Evaluation Method | Human Approval Boundary |
|---|---|---|---|---|---|---|---|---|
| **1. Producer** | `.claude/skills/producer/SKILL.md` | Maintain project schedule, Asana task breakdown, dependencies, weekly PPP, and Risk Register updates. | `docs/PLAN.md`, `docs/GDD.md`, GitHub Issues/PRs, Asana export JSON. | Read repo docs; draft Markdown plans & Asana task specs. Cannot alter locked scope or close gate tasks. | Prioritized sprint tasks, acceptance criteria, Risk Register diffs, weekly PPP drafts. | **To:** Student (EP) & Tech/Design Leads.<br>**Handoff:** Task spec with explicit acceptance criteria. | Check that all tasks map to G2/G3 deliverables and every `High` risk has a mitigation + trigger. | **Student (EP)** approves all schedule changes, scope cuts, and gate submissions; **Instructor** approves gate baselines. |
| **2. Design Lead** | `.claude/skills/design-lead/SKILL.md` | Specify grid rules, torch/spike mechanics, map layouts, balance tables, and G2/G4 playtest questions. | `docs/GDD.md`, `config/balance.json`, `docs/PLAYTEST_LOG.md`. | Read/edit `docs/GDD.md` and `config/balance.json` on feature branches. Cannot add combat or unapproved mechanics. | Updated GDD sections, `20x20` ASCII/JSON map layouts, balance parameter diffs, playtest protocols. | **To:** Tech Lead (for implementation) & QA (for invariant tests). | Verify layout solvability (at least 2 unspiked paths to exit) and alignment with the 3 Design Pillars. | **Student (Creative Director)** approves all mechanic rules, map layouts, and balance changes before merge. |
| **3. Tech Lead** | `.claude/skills/tech-lead/SKILL.md` | Implement TypeScript grid engine, 5-tile sensory filter, LLM adapter, deterministic fallback, and CI workflows. | `docs/CONFIG.md`, `docs/GDD.md`, `src/`, `tests/`. | Read/write `src/` and `tests/`; run local test suite (`npm test`). Cannot push directly to `main` or modify API spending caps. | Working game build, `sensoryFilter.ts`, `stalkerController.ts`, unit/integration tests, PRs. | **To:** QA Agent (for verification) & Student (for code review). | Deterministic unit suite (`npm run test:boundary`) + zero TypeScript build errors (`npm run build`). | **Student (Tech Owner)** reviews and merges all PRs and verifies spending/timeout guardrails. |
| **4. Art Lead** | `.claude/skills/art-lead/SKILL.md` | Establish 8-bit NES visual hierarchy, tile readability, lighting contrast, and UI feedback indicators. | `docs/GDD.md` (Sec 7.2), `assets/`, `deck/index.html`. | Generate/configure SVG/Canvas pixel sprites and CSS/Canvas palettes (`Kenney 1-Bit` CC0). | Tile palette mappings, torch flicker shaders, directional footstep wave sprites, Art Direction Peer Review table. | **To:** Tech Lead (for rendering integration) & Student (for visual review). | GDF Section 5.3 Art Direction check (Pass/Fail/CBB on clue/hazard readability in dark vs. lit rooms). | **Student (Creative Director)** inspects and approves visual readability and contrast in playable builds. |
| **5. Narrative & Audio** | `.claude/skills/narrative-audio/SKILL.md` | Create concise crypt environmental flavor text, HUD status logs, and procedural `JSFXR` 8-bit sound parameters. | `docs/GDD.md`, `src/audio/sfxConfig.json`. | Edit `src/audio/sfxConfig.json` and bounded UI log strings. Prohibited from adding multi-turn NPC dialogue trees. | Distance-scaled footstep Web Audio synth presets, hammer clang SFX, 1-line sensory status strings. | **To:** Tech Lead & QA (to verify audio distance cues match 5-tile stalker positions). | Playtest check: Can a player distinguish `2-tile` vs `5-tile` footsteps and hammer clangs accurately? | **Student (Creative Director)** approves all audio cues and UI text strings before inclusion. |
| **6. QA** | `.claude/skills/qa-lead/SKILL.md` | Write and run boundary-leakage tests, forced-timeout fallback tests, soft-lock checks, and bug reproduction reports. | `docs/GDD.md`, `docs/CONFIG.md`, `tests/`, `logs/session_traces/`. | Read all `src/` and `logs/`; write and execute tests in `tests/`. Cannot modify production engine code (`src/`) to make tests pass. | Automated Vitest suites, adversarial boundary reports, reproducible bug tickets with build hashes. | **To:** Tech Lead (for bug fixes) & Student (for release triage). | 100% pass rate on `test:boundary` (0 hidden-state leaks across 100 random seeds) and forced-timeout recovery test. | **Student (EP/CD)** makes final severity triage and accepted-defect decisions prior to gate reviews. |
| **7. Business Intelligence (BI)** | `.claude/skills/bi-analyst/SKILL.md` | Aggregate session JSONL traces, measure turn latency/cost vs. budgets, and summarize A/B playtest outcomes. | `logs/session_traces/`, `docs/PLAYTEST_LOG.md`, `docs/CONFIG.md`. | Read session logs and run analysis scripts (`scripts/analyze_traces.ts`). Cannot fabricate or cherry-pick runs; must report failed/timed-out runs. | Latency (p50/p95) & token cost tables, fallback trigger rates, A/B playtest behavior summaries with sample-size limitations noted. | **To:** Design Lead, Producer, and Student (for Gate 2–5 evidence packs). | Cross-check computed metrics against raw JSONL log files; ensure failed/unavailable API runs are explicitly included. | **Student** reviews and signs off on all telemetry interpretations before presenting at gates. |
| **8. Publishing & Release** | `.claude/skills/publishing-release/SKILL.md` | Package reproducible web builds, verify GitHub Pages deployment, check CC0 attribution, and audit gate links. | `package.json`, `README.md`, `deck/index.html`, `.github/workflows/`. | Build distribution bundles (`npm run build`), verify public URLs, check asset license compliance. Cannot tag Gold release without approval. | Deployment scripts, player run instructions in `README.md`, link-verification checklists for CourseWorks posts. | **To:** Student (for final submission check) & External Playtesters. | Fresh-browser incognito test: Can an external user load the build and pitch deck in `< 5 seconds` with zero setup errors? | **Student (EP)** authorizes public deployment; **Instructor** approves Gate commitments and Gold release. |

---

## 5. Retained Human Decisions vs. Agent Recommendations (G1 Log)

To maintain clear accountability between my human leadership (as Executive Producer and Creative Director) and my production agents' recommendations during Gate 1 concept formulation:

1. **Decision 1 — Rejecting the "Stun Dagger" Mechanic (Creative Director Override):**
   - *Agent Recommendation:* During GDD drafting, the `Design Lead` agent recommended giving the player a single-use "Stun Dagger" to survive one direct collision with the Blind Stalker.
   - *My Retained Decision:* **Rejected.** Following the November 9 First Pitch Round feedback to cut combat complexity, I overruled the stun dagger so that collision remains an instant fail state, forcing all tension onto spatial positioning, torch decoys, and iron door spikes.
2. **Decision 2 — Stimulus-Triggered Polling vs. Every-Turn Polling (Executive Producer Override):**
   - *Agent Recommendation:* The `Tech Lead` agent initially proposed calling the LLM on every single turn (`50 calls / 50-turn session`) regardless of distance.
   - *My Retained Decision:* **Rejected.** Calling the model when the stalker is `> 5 tiles` away from any heat or sound source wastes budget and violates our 5-tile sensory boundary. I mandated that the engine only query the LLM when a stimulus is inside the `5-tile Manhattan filter` (`~15–20 turns/session`), using deterministic patrol steps otherwise to guarantee our `<= 600ms` latency and `<= $0.005/session` cost budgets.

---

## 6. Evaluation Harness, Test Commands & CI Workflow Paths

All automated verification commands and CI paths are defined below (scheduled to go live in the repository during the Gate 1 -> Gate 2 prototype sprint): `[PROPOSED - G1]`

### 6.1 Test & Evaluation Commands (`package.json`)
- **`npm run test:unit`** — Runs deterministic rule invariant tests (`tests/engine/rules.test.ts`): verifies torch fuel decay (`-1/turn`), ember spawning (`6 turns`), and permanent `SPIKED_DOOR` collision blocking.
- **`npm run test:boundary`** — Runs the **5-Tile Knowledge Boundary Suite** (`tests/agents/sensoryBoundary.test.ts`): generates 100 randomized crypt states where the silent player is `6–15 tiles` away or holding inventory items, asserting that `sensoryFilter.getBoundedPayload()` contains **zero** references to `player.x`, `player.y`, `inventory`, or out-of-range tiles.
- **`npm run test:fallback`** — Runs the **Forced-Timeout & Invalid Action Suite** (`tests/agents/fallback.test.ts`): injects a simulated `1,500 ms` API delay and an illegal `STEP_NORTH` (into a spiked door), asserting that the engine aborts at `1,200 ms`, executes `fallbackStalker.ts`, preserves turn state, and logs `fallback_triggered: true`.
- **`npm run eval:stalker`** — Runs the **Budgeted Live Evaluation Suite** (`scripts/eval_stalker_live.ts`): executes 10 canonical corridor scenarios (e.g., *Dropped Torch vs. Hammer Vibration Dilemma*, *Spiked Door Reroute*) against the live model (`max_trials: 10`, `max_spend_usd: $0.05`), outputting latency (p50/p95), valid schema rate, tactical responsiveness, and total cost to `logs/eval_reports/g2_live_eval.json`.

### 6.2 Continuous Integration (CI) Workflow Path
- **Workflow File:** `.github/workflows/ci-verify.yml`
- **Triggers:** Every push and Pull Request to `main`.
- **Automated Checks:** Executes `npm ci`, `npm run build`, `npm run test:unit`, `npm run test:boundary`, and `npm run test:fallback` (deterministic checks run on every commit with `$0.00` API spend; `npm run eval:stalker` runs on tagged milestone builds prior to Gate reviews).

---

## 7. Marked Open Questions (To Resolve in Gate 2 Prototype)

- **`[OPEN QUESTION - OC1]` (Short-Term Memory Window Length):** Is a `3-turn` rolling memory buffer inside `stalkerMemory.ts` sufficient for the Blind Stalker to navigate around a corner after a hammer strike fades, or does `5 turns` produce more believable pursuit without making evasion unfair? *(Test in G2 evaluation harness).*
- **`[OPEN QUESTION - OC2]` (Structured Schema vs. Function Calling Latency):** Between `response_format: json_schema` and native `tools` function-calling on `gpt-4o-mini` / `gemini-2.5-flash`, which achieves lower p95 latency under our `600 ms` budget? *(Benchmark in G2 sprint Task T3).*
- **`[OPEN QUESTION - OC3]` (Patrol Heuristic When Outside 5 Tiles):** When zero stimuli exist within `5 tiles` and the stalker runs on deterministic patrol, should it bias toward rooms with the highest historical torch-burn count or follow a fixed central-corridor patrol loop? *(Compare during G2 internal playtest).*