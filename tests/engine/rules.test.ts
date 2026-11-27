import { describe, expect, it } from "vitest";
import ossuary from "../../src/content/ossuary.json";
import proof from "../../src/content/proof.json";
import { createGame, takeTurn } from "../../src/engine/game";
import { exitReachable } from "../../src/engine/sensory";
import type { Dir, GameState, MapFile } from "../../src/engine/types";

const proofMap = proof as MapFile;
const ossuaryMap = ossuary as MapFile;

async function move(state: GameState, dir: Dir): Promise<GameState> {
  return takeTurn(state, { type: "move", dir });
}

describe("torch, spike, and map rules", () => {
  it("loads both floors with one width and the stalker behind the player", () => {
    for (const map of [proofMap, ossuaryMap]) {
      const state = createGame(map, "DETERMINISTIC_FALLBACK");
      expect(new Set(map.rows.map((row) => row.length)).size).toBe(1);
      expect(state.player.lit).toBe(true);
      expect(state.player.spikes).toBe(2);
      expect(state.stalker.y).toBeLessThan(state.player.y);
    }
    expect(createGame(proofMap, "DETERMINISTIC_FALLBACK").rooms).toHaveLength(4);
    expect(createGame(ossuaryMap, "DETERMINISTIC_FALLBACK").rooms).toHaveLength(6);
  });

  it("burns one fuel per lit turn and drops a six-turn ember at zero", async () => {
    let state = createGame(proofMap, "STATIC_BASELINE");
    expect(state.player.fuel).toBe(proofMap.startFuel);
    state = await move(state, "E");
    expect(state.player.fuel).toBe(proofMap.startFuel - 1);
    expect(state.embers).toHaveLength(0);
    for (let i = 0; i < proofMap.startFuel - 1; i += 1) state = await takeTurn(state, { type: "wait" });
    expect(state.player.lit).toBe(false);
    expect(state.player.fuel).toBe(0);
    expect(state.embers[0]).toMatchObject({ x: state.player.x, y: state.player.y, turns: 6 });
  });

  it("does not spend a turn when the move is into a wall", async () => {
    const start = createGame(proofMap, "STATIC_BASELINE");
    const next = await move(start, "W");
    expect(next.turn).toBe(0);
    expect(next.player.fuel).toBe(start.player.fuel);
    expect(next.player.x).toBe(start.player.x);
  });

  it("permanently seals a door and blocks both sides", async () => {
    let state = createGame(proofMap, "STATIC_BASELINE");
    state = await move(state, "E");
    state = await move(state, "E");
    state = await takeTurn(state, { type: "spike", dir: "E" });
    expect(state.player.spikes).toBe(1);
    expect(state.spiked).toContain("4,3");
    expect(state.spikeRing).toEqual({ x: 4, y: 3 });
    const back = await move(state, "E");
    expect(back.player.x).toBe(state.player.x);
    expect(back.turn).toBe(state.turn);
  });

  it("ends a sealed run instead of soft-locking", async () => {
    let state = createGame(proofMap, "STATIC_BASELINE");
    state = await move(state, "E");
    state = await move(state, "E");
    state = await takeTurn(state, { type: "spike", dir: "E" });
    expect(state.status).toBe("sealed");
    expect(exitReachable(state)).toBe(false);
    expect(state.message).toContain("ALL PATHS TO EXIT SEALED");
  });

  it("picks up a torch and a spike on the ossuary side rooms", async () => {
    let state = createGame(ossuaryMap, "STATIC_BASELINE");
    const steps: Dir[] = ["E", "S", "S", "S", "S", "W"];
    for (const dir of steps) state = await move(state, dir);
    expect(state.player).toMatchObject({ x: 1, y: 7, spares: 2 });
    state = await move(state, "E");
    state = await move(state, "N");
    state = await move(state, "N");
    state = await move(state, "N");
    state = await move(state, "N");
    state = await move(state, "E");
    state = await move(state, "E");
    state = await move(state, "E");
    state = await move(state, "E");
    state = await move(state, "S");
    state = await move(state, "S");
    state = await move(state, "S");
    state = await move(state, "S");
    state = await move(state, "W");
    expect(state.player.spikes).toBe(3);
  });

  it("breaks a spiked door on the second thud", async () => {
    let state = createGame(proofMap, "DETERMINISTIC_FALLBACK");
    state.player = { ...state.player, x: 10, y: 4, lit: true, fuel: 6 };
    state.stalker = { x: 8, y: 4 };
    state.spiked = ["9,4"];
    state.spikeHits = {};
    state = await takeTurn(state, { type: "wait" });
    expect(state.message).toContain("THUD 1/2");
    expect(state.spiked).toContain("9,4");
    expect(state.spikeHits["9,4"]).toBe(1);
    state = await takeTurn(state, { type: "wait" });
    expect(state.message).toContain("THUD 2/2");
    expect(state.spiked).not.toContain("9,4");
    state = await takeTurn(state, { type: "wait" });
    expect(state.stalker.x).toBeGreaterThan(8);
  });

  it("treats a voluntary extinguish as a spent decoy", async () => {
    let state = createGame(proofMap, "STATIC_BASELINE");
    state = await takeTurn(state, { type: "extinguish" });
    expect(state.player.lit).toBe(false);
    expect(state.embers).toHaveLength(1);
    expect(state.embers[0].turns).toBe(6);
    const stayed = await takeTurn(state, { type: "light" });
    expect(stayed.player.lit).toBe(true);
    expect(stayed.player.spares).toBe(0);
  });
});
