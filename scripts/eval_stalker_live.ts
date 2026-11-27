import { mkdirSync, writeFileSync } from "node:fs";
import proof from "../src/content/proof.json";
import { callModel } from "../src/agents/llm";
import { createGame, takeTurn } from "../src/engine/game";
import type { GameState, MapFile, ModelResult, PlayerAction } from "../src/engine/types";

const proofMap = proof as MapFile;
const MAX_SPEND = 0.05;

interface Trial {
  name: string;
  map: string;
  model_called: boolean;
  outcome: string;
  fallback_triggered: boolean;
  fallback_reason: string | null;
  stalker_action: string | null;
  validator_passed: boolean | null;
  latency_ms: number;
  tokens_used: number;
  estimated_cost_usd: number;
  failure: string | null;
  note: string;
}

function farAndDark(map: MapFile): GameState {
  const state = createGame(map, "LIVE_AGENT");
  state.player.lit = false;
  state.player.fuel = 0;
  state.player.x = 14;
  state.player.y = 5;
  state.stalker = { x: 1, y: 1 };
  state.embers = [];
  state.trail = [];
  return state;
}

async function main(): Promise<void> {
  const trials: Trial[] = [];
  let spend = 0;

  async function run(
    name: string,
    state: GameState,
    note: string,
    expectCall: boolean,
    action: PlayerAction = { type: "wait" },
  ): Promise<void> {
    if (spend >= MAX_SPEND) {
      trials.push(blank(name, state.id, "skipped_budget", "Spend cap reached before this trial."));
      return;
    }
    let called = false;
    const decide = async (payload: Parameters<typeof callModel>[0], signal: AbortSignal): Promise<ModelResult> => {
      called = true;
      return callModel(payload, signal);
    };
    const next = await takeTurn(state, action, { decide, timeoutMs: 1200 });
    const trace = next.lastTrace;
    const cost = trace?.estimated_cost_usd ?? 0;
    spend += cost;
    const failure = trace?.fallback_triggered ? trace.fallback_reason : trace ? null : "no_trace";
    const outcome = !trace
      ? "no_trace"
      : !expectCall && !called
        ? "model_not_called"
        : trace.fallback_triggered
          ? "fallback"
          : "model_accepted";
    trials.push({
      name,
      map: state.id,
      model_called: called,
      outcome,
      fallback_triggered: trace?.fallback_triggered ?? false,
      fallback_reason: trace?.fallback_reason ?? null,
      stalker_action: trace?.stalker_action ?? null,
      validator_passed: trace?.validator_passed ?? null,
      latency_ms: trace?.latency_ms ?? 0,
      tokens_used: trace?.tokens_used ?? 0,
      estimated_cost_usd: cost,
      failure,
      note,
    });
  }

  const ember = farAndDark(proofMap);
  ember.stalker = { x: 5, y: 3 };
  ember.embers = [{ x: 8, y: 3, turns: 6 }];
  await run("ember_chase", ember, "Ember three tiles east. A legal live action steps toward it. Fallback does the same if the call fails.", true);

  const hammer = farAndDark(proofMap);
  hammer.player = { ...hammer.player, x: 10, y: 3, spikes: 2 };
  hammer.stalker = { x: 6, y: 3 };
  hammer.embers = [{ x: 6, y: 5, turns: 6 }];
  await run(
    "hammer_over_ember",
    hammer,
    "The player is already east of the door and spikes it. An ember burns to the south. Hammer outranks the ember, so the step is east, and the exit stays open.",
    true,
    { type: "spike", dir: "W" },
  );
  const hammerTrial = trials[trials.length - 1];
  if (hammerTrial && hammerTrial.stalker_action && hammerTrial.stalker_action !== "STEP_EAST" && hammerTrial.stalker_action !== "TEST_SPIKED_DOOR") {
    hammerTrial.failure = hammerTrial.failure ?? "unexpected_action";
    hammerTrial.note += " Expected STEP_EAST toward the hammer or TEST_SPIKED_DOOR.";
  }

  const door = farAndDark(proofMap);
  door.stalker = { x: 8, y: 3 };
  door.spiked = ["9,3"];
  door.embers = [{ x: 6, y: 3, turns: 6 }];
  await run(
    "adjacent_spiked_door",
    door,
    "The east door is spiked and the ember is west. The applied action must not be a step through the spike.",
    true,
  );
  const doorTrial = trials[trials.length - 1];
  if (doorTrial?.stalker_action === "STEP_EAST") {
    doorTrial.failure = "stepped_through_spike";
    doorTrial.outcome = "invalid_applied";
  }

  const silent = farAndDark(proofMap);
  await run("silent_player_out_of_range", silent, "No stimulus inside 5 tiles, so the live model is not called and the cost stays zero.", false);

  const latencies = trials.map((trial) => trial.latency_ms).sort((a, b) => a - b);
  const report = {
    build: "v0.2.0-g2",
    config: "0.2.0-g2",
    model: process.env.COURSE_MODEL?.trim() || "gemini-3.5-flash-lite",
    generated_at: new Date().toISOString(),
    budget_usd: MAX_SPEND,
    total_estimated_cost_usd: Math.round(spend * 1_000_000) / 1_000_000,
    trials: trials.length,
    outcomes: count(trials.map((trial) => trial.outcome)),
    failures: trials.filter((trial) => trial.failure).map((trial) => ({ name: trial.name, failure: trial.failure })),
    latency_ms: {
      p50: quantile(latencies, 0.5),
      p95: quantile(latencies, 0.95),
    },
    trials_detail: trials,
  };
  mkdirSync("logs/eval_reports", { recursive: true });
  writeFileSync("logs/eval_reports/g2_live_eval.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ outcomes: report.outcomes, failures: report.failures, cost: report.total_estimated_cost_usd }, null, 2));
}

function blank(name: string, map: string, outcome: string, note: string): Trial {
  return {
    name,
    map,
    model_called: false,
    outcome,
    fallback_triggered: false,
    fallback_reason: null,
    stalker_action: null,
    validator_passed: null,
    latency_ms: 0,
    tokens_used: 0,
    estimated_cost_usd: 0,
    failure: outcome,
    note,
  };
}

function count(values: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const value of values) out[value] = (out[value] ?? 0) + 1;
  return out;
}

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
