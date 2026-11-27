# Torchbearer's Descent

Single-character tactical grid survival. You ration a torch through a dark crypt while a blind stalker follows the heat and the hammer-noise you leave behind.

**Build `v0.2.0-g2`. Config `0.2.0-g2`. Game agent position: in the game.**

## Play

```sh
npm install
npm run dev
```

Open http://localhost:5173/. Arrow keys or WASD move. Period waits. R lights a torch. E drops the torch as an ember. Space, then a direction, spikes a door. Backtick opens the turn trace. Enter leaves the end card.

The title screen has the live stalker and the static spawns, on the four-room proof corridor and on the six-room ossuary. Static spawns do not chase. The live mode calls the model only when a sound or a heat source is inside five tiles, and uses the acoustic fallback if the call fails. Put `OPENAI_API_KEY` in an untracked `.env` if you want the live call. See `.env.example`. The key is read by the dev server, not by the page.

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

## Where the review materials are

- Recording script: `docs/RECORDING.md`
- Game design document, with Changes since G1: `docs/GDD.md`
- Configuration, with Changes since G1: `docs/CONFIG.md`
- Gate 1 plan, with the rating changes: `docs/PLAN.md`
- G3 scope lock, tasks through Gold, PPP, and the Risk Register: `docs/SCOPE_LOCK.md`
- Coverage map: `agent-team/coverage-map.md`
- Handoff and the decision on it: `agent-team/handoffs/2026-11-27-tech-to-qa.md`
- Reviewer gap: `agent-team/gaps/reviewer-cannot-play.md`
- Playtest log: `docs/PLAYTEST_LOG.md`
- Tracker: GitHub issue "G3 scope lock" in this repository
- Gate decisions: GitHub issue "Gate decisions"
- Pitch deck from Gate 1: `deck/index.html`
- CI: `.github/workflows/final.yml`
- In-game agent manifest: `agents/stalker_agent/manifest.json`

## References

Mechanic references are clean-room: Darkest Dungeon (Red Hook Studios), Alien: Isolation (Creative Assembly), and Brogue (Brian Walker). No copyrighted code or assets. The screen uses the Gate 1 deck's palette rather than a tileset. Kenney's 1-Bit Pack and JSFXR remain CC0 references and are not in this build.
