# G3 scope lock (Final project plan)

Proposed November 27, 2026. This becomes the baseline if G3 is approved. Later changes get a dated note and, if they move the baseline, an instructor decision on the Gate decisions issue.

**Decision requested.** G2 Approve authorizes refining this loop. G3 Approve authorizes production of the six-room floor below. A Hold needs either a loop a player cannot finish, or a plan that still depends on the nine-room floor.

## What stays

- One floor, six rooms, at most 16×12. `src/content/ossuary.json`.
- The proof corridor, four rooms, for the G2 recording. `src/content/proof.json`.
- One character. Orthogonal turns. Torch capacity 15. The proof floor starts the carried torch at 11 fuel. The ossuary starts it at 9. Ember 6 turns. A spike holds for two hunter thuds, then the door breaks.
- One Blind Stalker in the game. Five-tile filter. Live call when a stimulus is in range. Acoustic fallback. Static spawns on the title screen.
- Win on the stairs. Capture on the same tile. Enter restarts a sealed run.
- Deck palette, footstep cues from 6 tiles, red spike ring, three beeps, one-line end card.

## What is out

- Rooms 7–9, the 20×20 grid, and any second floor.
- Combat, stun items, stats, procedural rooms, shops, and dialogue.
- The stalker's reasoning on screen.
- A model call when nothing is inside 5 tiles.

## Fallbacks

- If a stimulus call exceeds 1200 ms, returns bad JSON, names an illegal step, or the session crosses $0.02: run the acoustic fallback, keep the turn, log `fallback_triggered` and the reason.
- If the live report's valid-action rate is under 70% or p95 is over 1200 ms before the recording: play the fallback hunter in the recording and show the trace file. Do not block the post on the call.
- If the December 2 Alpha check cannot show both a win and a capture on the six-room map: Gold ships the four-room proof floor. The hunter, the spike, and the static toggle stay.
- If the December 3 outside player never spikes: drop starting spikes from 2 to 1 and keep the red ring. Do not add a tutorial character.

## Acceptance checks

- **Alpha, Wednesday December 2.** On the ossuary map, one person can light a torch, drop an ember, spike a door, die on an open door, and reach the stairs on a spiked door. The mode toggle and the fallback trace work. `npm run test:unit` already walks that win and that capture. Incomplete work is listed on the tracker issue.
- **Beta, Friday December 4.** No new rooms and no new rules after this date. Content is the ossuary JSON. Remaining work is bugs, the three cues, and readability. A second person, different from the G2 player and outside the course, has played a revised encounter.
- **Gold, Saturday December 5.** A tagged build, the README steps, a fresh live eval that includes failures, the playtest log updated, and a 3 to 5 minute recording of that build.

## Tasks

- **T7. Alpha check on the ossuary.** Owner role: Tech Lead, delegated to the implementation agent, accepted by me. Due December 2. Depends on this lock. Done when win and capture are both exercised on `ossuary.json` and the issue lists anything still missing. Evidence: `tests/engine/hero.test.ts`.
- **T8. Second outside player.** Owner role: Design Lead. I do this myself. Due December 3. Depends on T7. Done when `docs/PLAYTEST_LOG.md` has a second id, what they did before the interpretation, and one change or one open question tied to a commit.
- **T9. Beta content lock.** Owner role: Producer. I do this myself. Due December 4. Depends on T8. Done when the issue says no new rooms after that commit.
- **T10. Gold candidate.** Owner role: Publishing and Release. I do this myself. Due December 5. Depends on T9. Done when the tag, the README, the eval rerun, and the recording all name the same build.

## Weekly PPP (November 27, 2026)

- **Progress:** The proof corridor bends, and a spike breaks on the second thud. The ossuary still runs. Twenty-three deterministic tests pass. CI is `.github/workflows/final.yml`. `npm run eval:stalker` on November 27 called `gemini-3.5-flash-lite`. Three stimulus trials were accepted: step east toward an ember, step east toward a hammer, and step west away from a spiked door. The silent trial was not called. p50 675 ms, p95 770 ms, estimated cost $0.00074. Report: `logs/eval_reports/g2_live_eval.json`.
- **Plans:** Record the narration. After the gate decision, T7 through T10. The December 3 player is a second person, on the current door rule.
- **Problems:** The narration is still mine to record, and the script for it stays off the remote. The key stays in an untracked `.env`, so a clone without that file still plays on the acoustic fallback. P1 played the permanent-spike build only.

## Risk register (updated November 27, 2026)

- **R1 Technology, Medium (was High).** If the live call misses 1200 ms at the recording, the turn uses the acoustic fallback and continues. Evidence: `tests/agents/fallback.test.ts` and `logs/eval_reports/g2_live_eval.json`. The November 27 keyed run accepted three actions, p95 770 ms, cost $0.00074, and skipped the silent trial. The rating stays Medium because that is one short run, not the recording. Mitigation: call only inside 5 tiles. Contingency: record the fallback hunter and show the trace. Owner: Tech Lead. Next check: the recording session.
- **R2 Boundary, Medium (was High).** If the payload grows a player field, the stalker cheats. Evidence: the boundary suite is green, including 100 far silent layouts. Mitigation: the reviewer blocks a diff that adds the field, and CI runs `npm run test:boundary` on every pull request. Contingency: do not merge. Owner: QA. Next check: the next pull request.
- **R3 Mechanics, High (unchanged).** If the two-thud door still feels like an early win, or the December 3 player never spikes, the pitch is not supported. Evidence: P1, outside the course, played the permanent-spike build, spiked a door the hunter could not pass, and said the urgency was mostly gone. That session is `docs/PLAYTEST_LOG.md`. The rating stays High because P1 has not played the door that breaks. Mitigation: a spike holds for two thuds, then breaks (`b2d86b5`). Contingency: starting spikes drop from 2 to 1 if the December 3 player never spikes. Owner: Design Lead. Next check: December 3.
- **R4 Soft lock, Low (was Medium).** Spiking the only exit ends the run with a restart line instead of hanging. Evidence: `tests/engine/rules.test.ts`. Owner: Tech Lead. Next check: Alpha.
- **R5 Timeline, Medium (unchanged).** Gold is December 5. Evidence: the playable loop exists, and rooms 7–9 are cut. Contingency: the four-room floor is the Gold map if Alpha cannot show win and capture on six rooms. Owner: Producer. Next check: December 2.
