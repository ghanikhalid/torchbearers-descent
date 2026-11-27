# Gap: the reviewer cannot play the build

- **Agent:** Boundary reviewer, `.claude/agents/boundary-reviewer.md`
- **First evidence:** November 27, 2026, browser pass of `http://localhost:5173/` at build `v0.2.0-g2`.

The reviewer is read-only and looks at the diff and the tests. The unit tests were green. The play screen still clipped the mode label off the right edge of the HUD (`LIVE STALKER` rendered as `LIVE STALK`). A test of `getBoundedPayload` cannot see that.

The label was shortened to `LIVE` or `STATIC` plus the build id, and the column was allowed to shrink. That fix is in `src/main.ts` and `src/style.css`.

This is one dated occurrence, not two. A second agent is not added off a single miss. If a later session misses another player-visible bug that the unit tests do not catch, the planned change is a Playwright check that starts the proof corridor, steps east, and saves a screenshot, owned by QA, before Beta. Until that second occurrence, QA stays the read-only reviewer and I play the build myself.
