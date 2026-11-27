import { describe, expect, it } from "vitest";
import ossuary from "../../src/content/ossuary.json";
import proof from "../../src/content/proof.json";
import { createGame, takeTurn } from "../../src/engine/game";
import type { Dir, GameState, MapFile, PlayerAction } from "../../src/engine/types";

const proofMap = proof as MapFile;
const ossuaryMap = ossuary as MapFile;

async function run(state: GameState, actions: PlayerAction[]): Promise<GameState> {
  let next = state;
  for (const action of actions) next = await takeTurn(next, action);
  return next;
}

function east(count: number): PlayerAction[] {
  return Array.from({ length: count }, () => ({ type: "move", dir: "E" as Dir }));
}

describe("hero loop", () => {
  it("wins the proof corridor when the last door is spiked", async () => {
    const end = await run(createGame(proofMap, "DETERMINISTIC_FALLBACK"), [
      ...east(9),
      { type: "spike", dir: "W" },
      ...east(4),
    ]);
    expect(end.status).toBe("won");
    expect(end.player.x).toBe(14);
    expect(end.spiked).toContain("9,3");
  });

  it("is captured on the proof corridor if the door stays open", async () => {
    const end = await run(createGame(proofMap, "DETERMINISTIC_FALLBACK"), [
      ...east(9),
      { type: "wait" },
      { type: "wait" },
      { type: "wait" },
      { type: "wait" },
    ]);
    expect(end.status).toBe("lost");
  });

  it("wins and loses on the six-room ossuary, and static spawns never chase", async () => {
    const win = await run(createGame(ossuaryMap, "DETERMINISTIC_FALLBACK"), [
      ...east(9),
      { type: "spike", dir: "W" },
      ...east(4),
    ]);
    expect(win.status).toBe("won");

    const loss = await run(createGame(ossuaryMap, "DETERMINISTIC_FALLBACK"), [
      ...east(9),
      { type: "wait" },
      { type: "wait" },
      { type: "wait" },
      { type: "wait" },
    ]);
    expect(loss.status).toBe("lost");

    let still = createGame(ossuaryMap, "STATIC_BASELINE");
    const start = { ...still.stalker };
    still = await run(still, [...east(9), { type: "wait" }, { type: "wait" }]);
    expect(still.stalker).toEqual(start);
    expect(still.status).toBe("playing");
  });
});
