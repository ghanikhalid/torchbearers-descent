# Torchbearer's Descent

Single-character tactical grid survival. You ration a torch through a dark crypt while a blind stalker follows the heat and the hammer-noise you leave behind.

**Build `v0.2.0-g2`. Config `0.2.0-g2`. Game agent position: in the game.**

## Play

```sh
npm install
npm run dev
```

Open http://localhost:5173/.

The title has four modes:

- **Live stalker.** The bent four-room floor. Gemini hunts the torch, the ember, and the clang of a spike. A spiked door holds for two hits, then breaks.
- **Static spawns.** The same floor. The creature never leaves its tile. Heat and hammer noise do nothing. This is the scripted baseline.
- **Ossuary — live.** Six rooms. A straight hall, plus a spare torch and a spare spike off to the side. Gemini hunts, and a door still breaks on the second thud.
- **Ossuary — static.** The six-room floor with the hunter frozen. The side rooms still hold their pickups. Cleared ground stays safe.

Controls:

- **Move.** Arrow keys or W A S D.
- **Wait and listen.** Period, or Q.
- **Light a spare torch.** R.
- **Drop the torch as an ember.** E. This spends it.
- **Spike the door you face.** Space, then a direction.
- **See whether Gemini answered.** Backtick. Enter leaves the end card.

On a live mode, the top-right label after a turn is the check. **GEMINI** means the model chose that step. **FALLBACK** plus a reason means the acoustic hunter moved. **QUIET** means nothing was inside five tiles, so Gemini was not called. Static always says **STATIC**.

The proof floor is not a straight line. Seven steps east hit a wall. Go south through the bend, then east. A spike holds for two thuds. Waiting there lets the second thud break the door.

Put `GEMINI_API_KEY` in an untracked `.env` if you want the live call. See `.env.example`. The key is read by the dev server, not by the page. Without it, live modes still play, on the fallback. The November 27 report is `logs/eval_reports/g2_live_eval.json`: three accepted actions from `gemini-3.5-flash-lite`, one silent trial with no call, p95 770 ms, estimated cost $0.00074.

## Reviewer setup

Node 20. The live hunter does not run on GitHub Pages. That host has no game server and no API key, so it cannot call Gemini.

```sh
npm install
cp .env.example .env
```

Write your own Gemini key on the `GEMINI_API_KEY` line. Leave that file uncommitted. Then `npm run dev` and open http://localhost:5173/.

Choose **Live stalker** or **Ossuary — live** and take one step. The top-right label is the check: **GEMINI** if the model chose the step, **FALLBACK** plus a reason if it did not, **QUIET** if nothing was inside five tiles and no call was made. Backtick shows the raw response, model id, latency, and cost. The two static modes never call the model. With an empty key, the live modes still play, using the acoustic fallback.

`npm run eval:stalker` repeats the four trials and rewrites `logs/eval_reports/g2_live_eval.json`. It reads the same `.env`.

## Check

```sh
npm test
npm run test:unit
npm run test:boundary
npm run test:fallback
npm run eval:stalker
npm run build
python3 -m team validate
```

`.github/workflows/final.yml` runs the team checks, `npm test`, and `npm run build` on every pull request. It does not call the model. The live report is committed at `logs/eval_reports/g2_live_eval.json`. Failures stay in that file when a trial falls back. The November 27 run did not fall back. After any edit under `agent-team/roles/` or `agent-team/handoffs/`, run `python3 -m team render` and commit the files it writes.

## The two development agents

These are the course agents. The Blind Stalker is a separate in-game agent.

- Tech Lead, the implementation agent. It may write `src/` and `tests/`. It may not merge, raise the cost cap, or add combat or a second floor. Files: `.claude/agents/team-tech.md` and `.agents/skills/team-tech/SKILL.md`. Role: `agent-team/roles/tech.md`.
- QA, the reviewer. It may write tests. It may not edit `src/` to make a failing test pass. Files: `.claude/agents/team-qa.md` and `.agents/skills/team-qa/SKILL.md`. Role: `agent-team/roles/qa.md`.
- The decided handoff, tech to QA, with the student decision filled in: `agent-team/handoffs/2026-11-27-tech-to-qa.md`.
- One line per development role: `agent-team/coverage-map.md`. Producer, Design, Art, Narrative, BI, and Publishing are the student.

## Where the review materials are

- Game design document, with Changes since G1: `docs/GDD.md`
- Configuration, with Changes since G1: `docs/CONFIG.md`
- Gate 1 plan, with the rating changes: `docs/PLAN.md`
- G3 scope lock, tasks through Gold, the weekly PPP, and the Risk Register: `docs/SCOPE_LOCK.md`. The same task list, PPP, and register are on the GitHub issue "G3 scope lock".
- Coverage map: `agent-team/coverage-map.md`
- Handoff and the decision on it: `agent-team/handoffs/2026-11-27-tech-to-qa.md`
- Reviewer gap: `agent-team/gaps/reviewer-cannot-play.md`
- Playtest log: `docs/PLAYTEST_LOG.md`
- Tracker: GitHub issue "G3 scope lock" in the course repository
- Gate decisions: GitHub issue "Gate decisions"
- Pitch deck from Gate 1: `deck/index.html`
- CI: `.github/workflows/final.yml`
- In-game agent manifest: `agents/stalker_agent/manifest.json`

## References

Mechanic references are clean-room: Darkest Dungeon (Red Hook Studios), Alien: Isolation (Creative Assembly), and Brogue (Brian Walker). No copyrighted code or assets. Board tiles are Kenney's 1-Bit Pack, CC0, in `public/sprites/kenney-1bit.png`. The license note is `public/sprites/KENNEY.txt`. JSFXR remains a CC0 reference and is not in this build.
