# Coverage map

One line per development role. The in-game Blind Stalker is not one of these roles.

- **Producer:** I do this myself. The scope lock is `docs/SCOPE_LOCK.md`.
- **Design Lead:** I do this myself. The current rules are the Changes since G1 section of `docs/GDD.md`.
- **Tech Lead:** Implementation agent, `AGENTS.md`. It may write `src/` and `tests/`. It cannot merge or raise the cost cap.
- **Art Lead:** I do this myself, using the Gate 1 deck palette in `deck/index.html` and `src/style.css`.
- **Narrative and Audio:** I do this myself. The Gold scope is the HUD lines and three synthesized cues. There is no dialogue.
- **QA:** Boundary reviewer, `.claude/agents/boundary-reviewer.md`. Read-only. It cannot edit the engine to make a test pass.
- **Business Intelligence:** I do this myself. The live report is `logs/eval_reports/g2_live_eval.json`, including failed trials.
- **Publishing and Release:** I do this myself. Run instructions are in `README.md`.
