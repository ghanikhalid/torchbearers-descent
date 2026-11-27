# Initial Playtest Log

- **Build:** `v0.2.0-g2`
- **Configuration:** `0.2.0-g2`
- **Question:** Does the hunt feel urgent, or does a spike that never opens let the player feel finished before the stairs?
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

November 27, 2026. One friend, outside the course. A turn-by-turn list was not kept, so none is invented here. The name is not written down.

- **Anonymous id:** P1
- **Consent read, and they agreed:** Not recorded in this note.
- **Build and config they played:** The build before `b2d86b5`, in which a spiked door stayed shut for the rest of the run. Not the bent floor, and not the two-thud door.
- **What they did, before any explanation:** They spiked a door with the hunter on the other side. The hunter could not get through. They said that felt like winning before winning, and that the urgency was mostly gone.
- **What I changed because of it:** A spike now holds for two hunter thuds, then the door breaks. Commit `b2d86b5`. The bend in the same commit is a separate change. P1 has not played the current build.

The question this session did not answer is whether two thuds brings that urgency back, and whether a player says the dropped light is what brought the hunter.
