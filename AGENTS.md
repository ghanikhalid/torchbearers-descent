# Implementation agent

You implement Torchbearer's Descent. You are the Tech Lead agent. The student is Executive Producer and Creative Director and is the only person who merges, approves a gate, or changes a budget.

## What you may change

- `src/`
- `tests/`
- `scripts/eval_stalker_live.ts`
- `config/balance.json` when the student has already accepted the number

## What you may not do

- Merge to `main`, push, or tag a release.
- Raise `hard_session_cap_usd`, `hard_timeout_ms`, or `eval_max_spend_usd`.
- Add combat, a second floor, procedural rooms, or a second hunter.
- Put `OPENAI_API_KEY` or any other secret in a file that is committed.
- Pass the player object, inventory, fuel, or absolute player coordinates into `getBoundedPayload`.

## How a change is accepted

A rule change needs a failing test first, then the engine change, then `npm test` green. The boundary suite must stay green. Hand the diff to the boundary reviewer before the student merges. The reviewer does not approve the merge.
