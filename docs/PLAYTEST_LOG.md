# Initial Playtest Log

- **Build:** `v0.2.0-g2`
- **Configuration:** `0.2.0-g2`
- **Question:** On the proof corridor, does a player outside the course spend an iron spike on the door behind them after the torch dies, and can they say that the dropped light is what brought the stalker?
- **Consent line to read before play:** "This is a class prototype. I will write down what you do. I will not write your name. The game logs moves, not anything you type. You can stop whenever you want."

## Procedure

1. Title screen, **Live stalker**, proof corridor. Do not explain the spike.
2. Say only: "The arrow keys move. You can stop when you want."
3. Write what they do before any explanation.
4. Then, if you want, show **Static spawns** on the same corridor.

## Developer walkthrough (not the external player)

November 27, 2026. I played build `v0.2.0-g2` in the browser. This is not the external session.

What happened, before the interpretation: I started the live proof corridor. The fuel pips read full and the stalker was visible one room-step north, with `(( !! )) from the north`. I stepped east. Turn became 01 and one fuel pip went dark. I continued east along the corridor. The torch died on the threshold and the log said an ember was smoldering. I spiked west. The door became a white cross. I stepped east onto the stairs. The card read `THE STAIRS`, spikes left 1, torches left 1, turn 14.

On a second start I chose static spawns and walked the same nine steps east. The sense line became `The crypt is quiet.` The figure did not follow.

Interpretation, separate from those actions: the loop can be finished, and the static figure does not hunt. I also saw the mode label clipped at the right edge of the window.

**Change from that observation:** the HUD mode line no longer reads `LIVE STALKER` in a column that cut it off. It reads `LIVE` or `STATIC` and the build id. Files: `src/main.ts`, `src/style.css`.

That walkthrough is the straight hall, before the bend and before a spike could break. It is not a play of the current floor.

Later the same day, still not an outside player, I started **Live stalker** on the bent floor and stepped east. The corner read `GEMINI · model chose this step`. `npm run eval:stalker` then accepted three stimulus actions from `gemini-3.5-flash-lite` and did not call the model on the silent trial. Estimated cost $0.00074. File: `logs/eval_reports/g2_live_eval.json`.

## External session

Not run yet. Do not invent it. When someone outside the course plays, fill these lines and do not edit the actions after the fact.

- **Anonymous id:**
- **Consent read, and they agreed:**
- **Build and config they played:**
- **What they did, in order, before any explanation:**
- **What I changed because of it, or the open question it left:**

The open question, until that session, is still OQ4: does the red ring on a spike, plus the footstep cue, get them to spend the spike without being told?
