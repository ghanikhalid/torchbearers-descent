# Torchbearer's Descent

Single-character tactical grid survival. You ration a torch through a dark crypt while a blind stalker follows the heat and the hammer-noise you leave behind.

**Build `v0.2.0-g2`. Config `0.2.0-g2`. Game agent position: in the game.**

## Play

```sh
npm install
npm run dev
```

Open http://localhost:5173/. Arrow keys or WASD move. Period waits. R lights a torch. E drops the torch as an ember. Space, then a direction, spikes a door. Backtick opens the turn trace. Enter leaves the end card.

The title screen has the live stalker and the static spawns, on the four-room proof corridor and on the six-room ossuary. Static spawns do not chase. The live mode calls `gemini-3.5-flash-lite` only when a sound or a heat source is inside five tiles, and uses the acoustic fallback if the call fails. Put `GEMINI_API_KEY` in an untracked `.env` if you want the live call. See `.env.example`. The key is read by the dev server, not by the page.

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

`.github/workflows/final.yml` runs the team checks, `npm test`, and `npm run build` on every pull request. It does not call the model. The live report is committed at `logs/eval_reports/g2_live_eval.json` and includes failed trials. After any edit under `agent-team/roles/` or `agent-team/handoffs/`, run `python3 -m team render` and commit the files it writes.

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
