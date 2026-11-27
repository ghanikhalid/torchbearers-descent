import { describe, expect, it } from "vitest";
import proof from "../../src/content/proof.json";
import { createGame } from "../../src/engine/game";
import { getBoundedPayload, payloadFor } from "../../src/engine/sensory";
import type { GameState, MapFile } from "../../src/engine/types";

const proofMap = proof as MapFile;

function quiet(state: GameState): GameState {
  state.player.lit = false;
  state.player.fuel = 0;
  state.player.spikes = 3;
  state.player.spares = 2;
  state.embers = [];
  state.trail = [];
  return state;
}

describe("5-tile sensory boundary", () => {
  it("omits a silent player, inventory, and anything farther than 5 tiles", () => {
    const state = quiet(createGame(proofMap, "DETERMINISTIC_FALLBACK"));
    state.player.x = 14;
    state.player.y = 5;
    state.stalker.x = 1;
    state.stalker.y = 1;
    const payload = payloadFor(state, null);
    const json = JSON.stringify(payload);
    expect(json).not.toMatch(/inventory|player|spikes|fuel|spares|torches/i);
    expect(payload.stimuli).toEqual([]);
    expect(payload).not.toHaveProperty("x");
    expect(payload).not.toHaveProperty("y");
  });

  it("keeps an ember at 5 tiles and drops an ember at 6", () => {
    const near = quiet(createGame(proofMap, "DETERMINISTIC_FALLBACK"));
    near.stalker = { x: 1, y: 1 };
    near.embers = [{ x: 6, y: 1, turns: 4 }];
    expect(payloadFor(near, null).stimuli.map((s) => s.distance)).toEqual([5]);

    const far = quiet(createGame(proofMap, "DETERMINISTIC_FALLBACK"));
    far.stalker = { x: 1, y: 1 };
    far.embers = [{ x: 7, y: 1, turns: 4 }];
    expect(payloadFor(far, null).stimuli).toEqual([]);
  });

  it("hears a lit torch only inside 5 tiles and never hears a silent adjacent player", () => {
    const lit = quiet(createGame(proofMap, "DETERMINISTIC_FALLBACK"));
    lit.player = { ...lit.player, x: 6, y: 1, lit: true, fuel: 4 };
    lit.stalker = { x: 1, y: 1 };
    expect(payloadFor(lit, null).stimuli[0].type).toBe("ACTIVE_TORCH_HEAT");

    const dark = quiet(createGame(proofMap, "DETERMINISTIC_FALLBACK"));
    dark.player = { ...dark.player, x: 2, y: 1, lit: false };
    dark.stalker = { x: 1, y: 1 };
    expect(payloadFor(dark, null).stimuli).toEqual([]);
  });

  it("passes 100 random far silent layouts with no hidden-state leak", () => {
    let seed = 27;
    const next = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    for (let i = 0; i < 100; i += 1) {
      const state = quiet(createGame(proofMap, "DETERMINISTIC_FALLBACK"));
      state.stalker = { x: 1 + Math.floor(next() * 3), y: 1 };
      do {
        state.player.x = 1 + Math.floor(next() * 14);
        state.player.y = 1 + Math.floor(next() * 5);
      } while (Math.abs(state.player.x - state.stalker.x) + Math.abs(state.player.y - state.stalker.y) < 6);
      const payload = payloadFor(state, null);
      const json = JSON.stringify(payload);
      expect(json).not.toMatch(/inventory|player|spikes|fuel|spares/i);
      expect(payload.stimuli.every((s) => s.distance <= 5)).toBe(true);
      expect(payload.stimuli).toEqual([]);
    }
  });

  it("builds a payload from a narrow input that has no player field", () => {
    const state = createGame(proofMap, "DETERMINISTIC_FALLBACK");
    const payload = getBoundedPayload({
      turn: 3,
      width: state.width,
      height: state.height,
      tiles: state.tiles,
      spiked: ["9,3"],
      stalker: { x: 8, y: 3 },
      stimuli: [{ type: "HAMMER_VIBRATION", dx: 1, dy: 0, distance: 1 }],
      memory: [],
    });
    expect(Object.keys(payload).sort()).toEqual(["adjacent", "blocked_directions", "memory", "stimuli", "turn"]);
    expect(payload.blocked_directions).toContain("E");
    expect(JSON.stringify(payload)).not.toMatch(/player|inventory/);
  });
});
