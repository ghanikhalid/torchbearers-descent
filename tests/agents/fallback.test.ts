import { describe, expect, it } from "vitest";
import proof from "../../src/content/proof.json";
import { HARD_TIMEOUT_MS, createGame, takeTurn } from "../../src/engine/game";
import type { GameState, MapFile } from "../../src/engine/types";

const proofMap = proof as MapFile;

function emberScene(): GameState {
  const state = createGame(proofMap, "LIVE_AGENT");
  state.player.lit = false;
  state.player.fuel = 0;
  state.player.x = 14;
  state.player.y = 5;
  state.stalker = { x: 5, y: 3 };
  state.embers = [{ x: 7, y: 3, turns: 6 }];
  state.trail = [];
  return state;
}

describe("stalker fallback", () => {
  it("uses a 1200ms hard timeout", () => {
    expect(HARD_TIMEOUT_MS).toBe(1200);
  });

  it("aborts a hung model call, steps toward the ember, and keeps the player's turn", async () => {
    const start = emberScene();
    const decide = () => new Promise<never>(() => {});
    const next = await takeTurn(start, { type: "wait" }, { decide, timeoutMs: 40 });
    expect(next.lastTrace?.fallback_triggered).toBe(true);
    expect(next.lastTrace?.fallback_reason).toBe("timeout");
    expect(next.stalker).toEqual({ x: 6, y: 3 });
    expect(next.player).toMatchObject({ x: start.player.x, y: start.player.y, spikes: start.player.spikes });
    expect(next.turn).toBe(1);
  });

  it("rejects a step into a wall and still moves by the fallback", async () => {
    const start = emberScene();
    start.stalker = { x: 1, y: 1 };
    start.embers = [{ x: 1, y: 3, turns: 6 }];
    const decide = async () => ({
      decision: {
        action: "STEP_NORTH" as const,
        target_stimulus: "EMBER_HEAT" as const,
        acoustic_cue: "CAUTIOUS_STALK" as const,
        reasoning_trace: "North into the wall.",
      },
      latency_ms: 12,
      tokens_used: 20,
      estimated_cost_usd: 0.00001,
      raw: { action: "STEP_NORTH" },
    });
    const next = await takeTurn(start, { type: "wait" }, { decide });
    expect(next.lastTrace?.validator_passed).toBe(false);
    expect(next.lastTrace?.fallback_triggered).toBe(true);
    expect(next.lastTrace?.fallback_reason).toBe("invalid_action");
    expect(next.stalker).toEqual({ x: 1, y: 2 });
  });

  it("forces the timeout path without calling the model", async () => {
    const start = emberScene();
    let called = false;
    const decide = async () => {
      called = true;
      throw new Error("should not be called");
    };
    const next = await takeTurn(start, { type: "wait" }, { decide, forceTimeout: true });
    expect(called).toBe(false);
    expect(next.lastTrace?.fallback_triggered).toBe(true);
    expect(next.lastTrace?.fallback_reason).toBe("timeout");
    expect(next.stalker.x).toBe(6);
  });

  it("does not call the model when nothing is inside 5 tiles", async () => {
    const state = createGame(proofMap, "LIVE_AGENT");
    state.player.lit = false;
    state.player.fuel = 0;
    state.player.x = 14;
    state.player.y = 5;
    state.stalker = { x: 1, y: 1 };
    state.embers = [];
    state.trail = [];
    let called = false;
    const decide = async () => {
      called = true;
      throw new Error("should not be called");
    };
    const next = await takeTurn(state, { type: "wait" }, { decide });
    expect(called).toBe(false);
    expect(next.lastTrace?.fallback_triggered).toBe(false);
    expect(next.lastTrace?.estimated_cost_usd).toBe(0);
  });
});
