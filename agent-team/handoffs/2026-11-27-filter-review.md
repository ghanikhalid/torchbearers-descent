# Handoff: implementation agent to boundary reviewer

- **Date:** November 27, 2026
- **From:** Implementation agent (`AGENTS.md`)
- **To:** Boundary reviewer (`.claude/agents/boundary-reviewer.md`)
- **Student decision:** recorded at the bottom. The reviewer does not approve it.

## What to use

- `src/engine/sensory.ts`, especially `getBoundedPayload` and `payloadFor`
- `tests/agents/sensoryBoundary.test.ts`
- `tests/agents/fallback.test.ts`
- The Changes since G1 section of `docs/GDD.md` and `docs/CONFIG.md`

## What to produce

A finding list in the reviewer's format. Acceptance is `npm run test:boundary` and `npm run test:fallback` green, and no payload key for the player, inventory, fuel, or spikes.

## Evidence

`npm test` on November 27: 20 tests passed, including the 100-seed boundary sweep, the 1200 ms timeout constant, a 40 ms hung-call abort that still steps toward the ember, and an illegal `STEP_NORTH` into a wall that is rejected.

While wiring the payload I considered passing `player.x` and `player.y` whenever the torch is lit, because a relative vector is less convenient to path. I rejected that. A lit torch is already an `ACTIVE_TORCH_HEAT` stimulus with `dx` and `dy`. Adding the player keys would fail `sensoryBoundary.test.ts`, and a later edit could reuse those keys for a silent player. The reviewer is asked to confirm the payload still has no player key. The relative heat vector stays. The player object stays out of `getBoundedPayload`.

## Student decision

I keep the boundary as specified at Gate 1. The stalker learns a heat or a hammer inside 5 tiles, not the player's inventory and not a labeled coordinate. Merge is still mine. The reviewer does not get write access to `src/` to "fix" the test.
