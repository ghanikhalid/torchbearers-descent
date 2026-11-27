import balance from "../../config/balance.json";
import { BUILD_VERSION, CONFIG_VERSION } from "../version";
import {
  applyStalkerAction,
  decisionIsValid,
  exitReachable,
  fallbackDecision,
  footstepCue,
  keyOf,
  manhattan,
  neighbor,
  passable,
  payloadFor,
  remember,
  visibleTiles,
} from "./sensory";
import type {
  BoundedPayload,
  Decider,
  Dir,
  GameState,
  MapFile,
  Mode,
  ModelResult,
  PlayerAction,
  Tile,
  Trace,
  TurnOptions,
} from "./types";

export const HARD_TIMEOUT_MS = balance.hard_timeout_ms;
export const HARD_SESSION_CAP_USD = balance.hard_session_cap_usd;

const DIR_NAME: Record<Dir, string> = { N: "north", S: "south", E: "east", W: "west" };

export function createGame(map: MapFile, mode: Mode): GameState {
  const height = map.rows.length;
  const width = map.rows[0]?.length ?? 0;
  const tiles: Tile[][] = [];
  const pickups: GameState["pickups"] = [];
  let player = { x: 1, y: 1 };
  let stalker = { x: 1, y: 1 };
  for (let y = 0; y < height; y += 1) {
    const row = map.rows[y];
    if (row.length !== width) throw new Error(`${map.id} row ${y} has width ${row.length}, expected ${width}`);
    const line: Tile[] = [];
    for (let x = 0; x < width; x += 1) {
      const ch = row[x];
      if (ch === "#") line.push("wall");
      else if (ch === "D") line.push("door");
      else if (ch === ">") line.push("stairs");
      else if (ch === "@" || ch === "S" || ch === "." || ch === "T" || ch === "I") line.push("floor");
      else throw new Error(`${map.id} has unknown tile '${ch}' at ${x},${y}`);
      if (ch === "@") player = { x, y };
      if (ch === "S") stalker = { x, y };
      if (ch === "T") pickups.push({ x, y, kind: "torch" });
      if (ch === "I") pickups.push({ x, y, kind: "spike" });
    }
    tiles.push(line);
  }
  const state: GameState = {
    id: map.id,
    title: map.title,
    tiles,
    width,
    height,
    rooms: map.rooms,
    player: {
      x: player.x,
      y: player.y,
      spares: map.spares,
      fuel: map.startFuel,
      lit: map.startFuel > 0,
      spikes: map.spikes,
    },
    stalker,
    embers: [],
    pickups,
    spiked: [],
    spikeHits: {},
    trail: [],
    seen: [],
    turn: 0,
    mode,
    status: "playing",
    message: "The torch is lit. Something is loose in the dark behind you.",
    sense: "The crypt is quiet.",
    sfx: [],
    memory: [],
    sessionCost: 0,
    spikeRing: null,
    lastTrace: null,
    torchCapacity: balance.torch_capacity,
    emberDuration: balance.ember_duration_turns,
    sensoryRadius: balance.stalker_sensory_radius,
    visionRadius: balance.vision_radius,
    cueRadius: balance.cue_radius,
    configVersion: CONFIG_VERSION,
    buildVersion: BUILD_VERSION,
  };
  if (state.player.lit) state.trail.push({ x: state.player.x, y: state.player.y });
  reveal(state);
  state.sense = describeSense(state);
  return state;
}

export async function takeTurn(prev: GameState, action: PlayerAction, opts: TurnOptions = {}): Promise<GameState> {
  if (prev.status !== "playing") return prev;
  const illegal = rejectReason(prev, action);
  if (illegal) return { ...prev, message: illegal, sfx: [] };

  const state = structuredClone(prev);
  state.spikeRing = null;
  state.lastTrace = null;
  state.sfx = [];
  let hammer: { x: number; y: number } | null = null;

  if (action.type === "move") {
    const n = neighbor(state.player.x, state.player.y, action.dir);
    state.player.x = n.x;
    state.player.y = n.y;
    state.message = `You step ${DIR_NAME[action.dir]}.`;
    state.sfx.push("step");
    takePickup(state);
  } else if (action.type === "wait") {
    state.message = "You hold still and listen.";
  } else if (action.type === "light") {
    state.player.spares -= 1;
    state.player.lit = true;
    state.player.fuel = state.torchCapacity;
    state.message = "You strike a fresh torch.";
    state.sfx.push("light");
  } else if (action.type === "extinguish") {
    state.player.lit = false;
    state.player.fuel = 0;
    dropEmber(state);
    state.message = "You smother the torch. The ember stays behind.";
    state.sfx.push("hiss");
  } else if (action.type === "spike") {
    const n = neighbor(state.player.x, state.player.y, action.dir);
    state.player.spikes -= 1;
    const spikedId = keyOf(n.x, n.y);
    state.spiked.push(spikedId);
    state.spikeHits[spikedId] = 0;
    hammer = { x: n.x, y: n.y };
    state.spikeRing = { x: n.x, y: n.y };
    state.message = "You hammer an iron spike. The clang carries.";
    state.sfx.push("clang");
    if (!exitReachable(state)) {
      state.status = "sealed";
      state.message = "ALL PATHS TO EXIT SEALED — PRESS ENTER TO RESTART";
    }
  }

  if (sameTile(state.player, state.stalker)) return lose(state);
  if (state.tiles[state.player.y][state.player.x] === "stairs") return win(state);

  if (state.player.lit && action.type !== "light") {
    state.player.fuel -= 1;
    if (state.player.fuel <= 0) {
      state.player.fuel = 0;
      state.player.lit = false;
      dropEmber(state);
      state.message = "The torch dies. An ember smolders where you stand.";
      state.sfx.push("hiss");
    }
  }
  if (state.player.lit) pushTrail(state, state.player.x, state.player.y);
  const embersAlreadyThere = new Set(prev.embers.map((e) => keyOf(e.x, e.y)));

  if (state.status === "sealed") {
    state.turn += 1;
    reveal(state);
    state.sense = describeSense(state);
    return state;
  }

  const impact = await resolveStalker(state, hammer, opts);
  tickEmbers(state, embersAlreadyThere);
  state.turn += 1;
  reveal(state);
  if (sameTile(state.player, state.stalker)) return lose(state);
  state.sense = describeSense(state);
  if (impact === "thud") {
    state.message = `${state.message} [THUD 1/2. THE DOOR HOLDS]`;
    state.sfx.push("thud");
  } else if (impact === "break") {
    state.message = `${state.message} [THUD 2/2. THE DOOR SPLINTERS]`;
    state.sfx.push("thud");
  }
  return state;
}

function rejectReason(state: GameState, action: PlayerAction): string | null {
  if (action.type === "move") {
    const n = neighbor(state.player.x, state.player.y, action.dir);
    if (!passable(state, n.x, n.y)) return "The stone does not give.";
  }
  if (action.type === "light") {
    if (state.player.lit) return "The torch is already lit.";
    if (state.player.spares <= 0) return "You have no torch to light.";
  }
  if (action.type === "extinguish" && !state.player.lit) return "You are already in the dark.";
  if (action.type === "spike") {
    if (state.player.spikes <= 0) return "You have no iron spikes.";
    const n = neighbor(state.player.x, state.player.y, action.dir);
    if (!passable(state, n.x, n.y) && state.tiles[n.y]?.[n.x] !== "door") return "There is no door there.";
    if (!n || state.tiles[n.y]?.[n.x] !== "door") return "There is no door there.";
    if (state.spiked.includes(keyOf(n.x, n.y))) return "That door is already spiked.";
  }
  return null;
}

async function resolveStalker(
  state: GameState,
  hammer: { x: number; y: number } | null,
  opts: TurnOptions,
): Promise<"thud" | "break" | null> {
  if (state.mode === "STATIC_BASELINE") {
    state.lastTrace = traceOf(state, null, null, true, false, null, 0, 0, 0, "STATIC_HOLD");
    return null;
  }

  const payload = payloadFor(state, hammer);
  remember(state, payload);
  const timeoutMs = opts.timeoutMs ?? HARD_TIMEOUT_MS;
  const wantsModel =
    state.mode === "LIVE_AGENT" &&
    payload.stimuli.length > 0 &&
    state.sessionCost < HARD_SESSION_CAP_USD &&
    !opts.forceTimeout;

  let fallback = false;
  let reason: string | null = null;
  let raw: unknown = null;
  let latency = 0;
  let tokens = 0;
  let cost = 0;
  let validatorPassed = true;
  let decision = fallbackDecision(state, hammer);

  if (opts.forceTimeout) {
    fallback = true;
    reason = "timeout";
    validatorPassed = false;
  } else if (state.sessionCost >= HARD_SESSION_CAP_USD && state.mode === "LIVE_AGENT" && payload.stimuli.length > 0) {
    fallback = true;
    reason = "budget";
    validatorPassed = false;
  } else if (wantsModel) {
    if (!opts.decide) {
      fallback = true;
      reason = "no_credentials";
      validatorPassed = false;
    } else {
      const started = Date.now();
      try {
        const result = await runDecider(opts.decide, payload, timeoutMs);
        raw = result.raw;
        latency = result.latency_ms;
        tokens = result.tokens_used;
        cost = result.estimated_cost_usd;
        state.sessionCost = roundCost(state.sessionCost + cost);
        if (decisionIsValid(state, result.decision)) {
          decision = result.decision;
          fallback = false;
          validatorPassed = true;
        } else {
          fallback = true;
          reason = "invalid_action";
          validatorPassed = false;
          decision = fallbackDecision(state, hammer);
        }
      } catch (error) {
        fallback = true;
        reason = errorCode(error);
        latency = Date.now() - started;
        decision = fallbackDecision(state, hammer);
      }
    }
  }

  const impact = applyStalkerAction(state, decision);
  state.lastTrace = traceOf(
    state,
    payload,
    raw,
    validatorPassed,
    fallback,
    reason,
    latency,
    tokens,
    cost,
    decision.action,
  );
  return impact;
}

async function runDecider(decide: Decider, payload: BoundedPayload, timeoutMs: number): Promise<ModelResult> {
  const ac = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ac.abort();
      reject(Object.assign(new Error("timeout"), { code: "timeout" }));
    }, timeoutMs);
  });
  try {
    return await Promise.race([decide(payload, ac.signal), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function traceOf(
  state: GameState,
  payload: Trace["bounded_sensory_payload"],
  raw: unknown,
  validatorPassed: boolean,
  fallback: boolean,
  reason: string | null,
  latency: number,
  tokens: number,
  cost: number,
  action: string,
): Trace {
  return {
    turn_id: state.turn + 1,
    bounded_sensory_payload: payload,
    agent_raw_response: raw,
    validator_passed: validatorPassed,
    fallback_triggered: fallback,
    fallback_reason: reason,
    latency_ms: latency,
    tokens_used: tokens,
    estimated_cost_usd: cost,
    stalker_action: action,
  };
}

function errorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error && typeof error.code === "string") return error.code;
  if (error instanceof Error && error.name === "AbortError") return "timeout";
  return "timeout";
}

function dropEmber(state: GameState): void {
  const existing = state.embers.find((e) => e.x === state.player.x && e.y === state.player.y);
  if (existing) existing.turns = state.emberDuration;
  else state.embers.push({ x: state.player.x, y: state.player.y, turns: state.emberDuration });
  pushTrail(state, state.player.x, state.player.y);
}

function tickEmbers(state: GameState, alreadyThere: Set<string>): void {
  state.embers = state.embers
    .map((ember) =>
      alreadyThere.has(keyOf(ember.x, ember.y)) ? { ...ember, turns: ember.turns - 1 } : ember,
    )
    .filter((ember) => ember.turns > 0);
}

function pushTrail(state: GameState, x: number, y: number): void {
  const last = state.trail[state.trail.length - 1];
  if (!last || last.x !== x || last.y !== y) state.trail.push({ x, y });
}

function takePickup(state: GameState): void {
  const index = state.pickups.findIndex((p) => p.x === state.player.x && p.y === state.player.y);
  if (index < 0) return;
  const pickup = state.pickups[index];
  state.pickups.splice(index, 1);
  if (pickup.kind === "torch") {
    state.player.spares += 1;
    state.message = "You take a spare torch.";
  } else {
    state.player.spikes += 1;
    state.message = "You take an iron spike.";
  }
}

function reveal(state: GameState): void {
  for (const id of visibleTiles(state)) {
    if (!state.seen.includes(id)) state.seen.push(id);
  }
}

export function roomName(state: GameState): string {
  const room = state.rooms.find(
    (r) => state.player.x >= r.x0 && state.player.x <= r.x1 && state.player.y >= r.y0 && state.player.y <= r.y1,
  );
  return room?.name ?? "Crypt";
}

export function describeSense(state: GameState): string {
  const distance = manhattan(state.player.x, state.player.y, state.stalker.x, state.stalker.y);
  const cue = footstepCue(distance, state.cueRadius);
  if (!cue) return "The crypt is quiet.";
  const dx = state.stalker.x - state.player.x;
  const dy = state.stalker.y - state.player.y;
  const axis = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "east" : "west") : dy > 0 ? "south" : "north";
  return `${cue} from the ${axis}`;
}

function lose(state: GameState): GameState {
  state.status = "lost";
  state.message = "The stalker finds you. The torch goes out.";
  state.sense = "(( !!! ))";
  state.sfx.push("lose");
  state.turn += 1;
  reveal(state);
  return state;
}

function win(state: GameState): GameState {
  state.status = "won";
  state.message = "You reach the stairs.";
  state.sense = "Cold air moves above the steps.";
  state.sfx.push("win");
  state.turn += 1;
  reveal(state);
  return state;
}

function sameTile(a: { x: number; y: number }, b: { x: number; y: number }): boolean {
  return a.x === b.x && a.y === b.y;
}

function roundCost(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000;
}

export function cueGlyph(state: GameState): string | null {
  return footstepCue(
    manhattan(state.player.x, state.player.y, state.stalker.x, state.stalker.y),
    state.cueRadius,
  );
}
