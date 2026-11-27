import type {
  BoundedPayload,
  Dir,
  GameState,
  MemoryEvent,
  StalkerDecision,
  StimulusType,
} from "./types";

export const DIRS: Dir[] = ["N", "E", "S", "W"];

export const DIR_DELTA: Record<Dir, { x: number; y: number }> = {
  N: { x: 0, y: -1 },
  S: { x: 0, y: 1 },
  E: { x: 1, y: 0 },
  W: { x: -1, y: 0 },
};

const STEP_TO_DIR: Record<string, Dir> = {
  STEP_NORTH: "N",
  STEP_SOUTH: "S",
  STEP_EAST: "E",
  STEP_WEST: "W",
};

const STIMULUS_RANK: Record<string, number> = {
  HAMMER_VIBRATION: 0,
  ACTIVE_TORCH_HEAT: 1,
  EMBER_HEAT: 2,
};

export function keyOf(x: number, y: number): string {
  return `${x},${y}`;
}

export function manhattan(ax: number, ay: number, bx: number, by: number): number {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function inBounds(state: GameState, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < state.width && y < state.height;
}

export function isSpiked(state: GameState, x: number, y: number): boolean {
  return state.tiles[y][x] === "door" && state.spiked.includes(keyOf(x, y));
}

export function passable(state: GameState, x: number, y: number): boolean {
  if (!inBounds(state, x, y)) return false;
  const tile = state.tiles[y][x];
  if (tile === "wall") return false;
  if (tile === "door" && state.spiked.includes(keyOf(x, y))) return false;
  return tile === "floor" || tile === "door" || tile === "stairs";
}

export function neighbor(x: number, y: number, dir: Dir): { x: number; y: number } {
  const d = DIR_DELTA[dir];
  return { x: x + d.x, y: y + d.y };
}

export function dirFrom(ax: number, ay: number, bx: number, by: number): Dir {
  if (bx > ax) return "E";
  if (bx < ax) return "W";
  if (by > ay) return "S";
  return "N";
}

export function compass(dx: number, dy: number): string {
  if (dx === 0 && dy === 0) return "HERE";
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? "E" : "W";
  return dy > 0 ? "S" : "N";
}

interface AbsoluteStimulus {
  type: StimulusType;
  x: number;
  y: number;
  distance: number;
}

export function collectStimuli(
  state: GameState,
  hammer: { x: number; y: number } | null,
): AbsoluteStimulus[] {
  const out: AbsoluteStimulus[] = [];
  if (hammer) {
    out.push({
      type: "HAMMER_VIBRATION",
      x: hammer.x,
      y: hammer.y,
      distance: manhattan(state.stalker.x, state.stalker.y, hammer.x, hammer.y),
    });
  }
  if (state.player.lit) {
    out.push({
      type: "ACTIVE_TORCH_HEAT",
      x: state.player.x,
      y: state.player.y,
      distance: manhattan(state.stalker.x, state.stalker.y, state.player.x, state.player.y),
    });
  }
  for (const ember of state.embers) {
    out.push({
      type: "EMBER_HEAT",
      x: ember.x,
      y: ember.y,
      distance: manhattan(state.stalker.x, state.stalker.y, ember.x, ember.y),
    });
  }
  return out;
}

export interface BoundedInput {
  turn: number;
  width: number;
  height: number;
  tiles: GameState["tiles"];
  spiked: string[];
  stalker: { x: number; y: number };
  stimuli: { type: StimulusType; dx: number; dy: number; distance: number }[];
  memory: MemoryEvent[];
}

/** The model payload. It never receives the player, inventory, or absolute coordinates. */
export function getBoundedPayload(input: BoundedInput): BoundedPayload {
  const adjacent = DIRS.map((dir) => {
    const n = neighbor(input.stalker.x, input.stalker.y, dir);
    const inside = n.x >= 0 && n.y >= 0 && n.x < input.width && n.y < input.height;
    const tile = inside ? input.tiles[n.y][n.x] : "wall";
    const spiked = inside && tile === "door" && input.spiked.includes(keyOf(n.x, n.y));
    const open = inside && (tile === "floor" || tile === "stairs" || (tile === "door" && !spiked));
    return { dir, passable: open, spiked };
  });
  return {
    turn: input.turn,
    adjacent,
    blocked_directions: adjacent.filter((a) => !a.passable).map((a) => a.dir),
    stimuli: input.stimuli.map((s) => ({
      type: s.type,
      dx: s.dx,
      dy: s.dy,
      distance: s.distance,
    })),
    memory: input.memory.map((m) => ({ ...m })),
  };
}

export function payloadFor(state: GameState, hammer: { x: number; y: number } | null): BoundedPayload {
  const stimuli = collectStimuli(state, hammer)
    .filter((s) => s.distance <= state.sensoryRadius && s.distance > 0)
    .sort(rankStimuli)
    .map((s) => ({
      type: s.type,
      dx: s.x - state.stalker.x,
      dy: s.y - state.stalker.y,
      distance: s.distance,
    }));
  return getBoundedPayload({
    turn: state.turn,
    width: state.width,
    height: state.height,
    tiles: state.tiles,
    spiked: state.spiked,
    stalker: { x: state.stalker.x, y: state.stalker.y },
    stimuli,
    memory: state.memory,
  });
}

function rankStimuli(a: AbsoluteStimulus, b: AbsoluteStimulus): number {
  const byType = (STIMULUS_RANK[a.type] ?? 9) - (STIMULUS_RANK[b.type] ?? 9);
  return byType !== 0 ? byType : a.distance - b.distance;
}

type Step = { kind: "step"; dir: Dir } | { kind: "test" } | { kind: "hold" };

export function stepToward(state: GameState, tx: number, ty: number): Step {
  const sx = state.stalker.x;
  const sy = state.stalker.y;
  if (sx === tx && sy === ty) return { kind: "hold" };
  const start = keyOf(sx, sy);
  const prev = new Map<string, string | null>();
  prev.set(start, null);
  const queue: { x: number; y: number }[] = [{ x: sx, y: sy }];
  let found = false;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.x === tx && cur.y === ty) {
      found = true;
      break;
    }
    for (const dir of DIRS) {
      const n = neighbor(cur.x, cur.y, dir);
      const id = keyOf(n.x, n.y);
      if (prev.has(id) || !inBounds(state, n.x, n.y)) continue;
      const spikedDoor = isSpiked(state, n.x, n.y);
      if (spikedDoor) {
        if (n.x === tx && n.y === ty) {
          prev.set(id, keyOf(cur.x, cur.y));
          found = true;
        }
        continue;
      }
      if (!passable(state, n.x, n.y)) continue;
      prev.set(id, keyOf(cur.x, cur.y));
      queue.push(n);
      if (n.x === tx && n.y === ty) {
        found = true;
        break;
      }
    }
    if (found) break;
  }
  if (!found) return adjacentTest(state);
  let cursor = keyOf(tx, ty);
  let parent = prev.get(cursor);
  if (parent == null) return { kind: "hold" };
  while (parent !== start && parent != null) {
    cursor = parent;
    parent = prev.get(cursor) ?? null;
  }
  const [cx, cy] = cursor.split(",").map(Number);
  if (isSpiked(state, cx, cy)) return { kind: "test" };
  return { kind: "step", dir: dirFrom(sx, sy, cx, cy) };
}

function adjacentTest(state: GameState): Step {
  for (const dir of DIRS) {
    const n = neighbor(state.stalker.x, state.stalker.y, dir);
    if (inBounds(state, n.x, n.y) && isSpiked(state, n.x, n.y)) return { kind: "test" };
  }
  return { kind: "hold" };
}

function patrolTarget(state: GameState): { x: number; y: number } | null {
  if (state.trail.length === 0) return null;
  const here = state.trail.findIndex((t) => t.x === state.stalker.x && t.y === state.stalker.y);
  if (here >= 0) {
    return state.trail[here + 1] ?? null;
  }
  let best = state.trail[0];
  let bestD = manhattan(state.stalker.x, state.stalker.y, best.x, best.y);
  for (const tile of state.trail) {
    const d = manhattan(state.stalker.x, state.stalker.y, tile.x, tile.y);
    if (d < bestD) {
      best = tile;
      bestD = d;
    }
  }
  return bestD === 0 ? null : best;
}

export function fallbackDecision(state: GameState, hammer: { x: number; y: number } | null): StalkerDecision {
  const heard = collectStimuli(state, hammer)
    .filter((s) => s.distance <= state.sensoryRadius && s.distance > 0)
    .sort(rankStimuli);
  const target = heard[0];
  const step = target ? stepToward(state, target.x, target.y) : (() => {
    const patrol = patrolTarget(state);
    return patrol ? stepToward(state, patrol.x, patrol.y) : ({ kind: "hold" } as Step);
  })();
  return stepToDecision(step, target?.type ?? (state.trail.length ? "CLEARED_CORRIDOR_PATROL" : "NONE"));
}

function stepToDecision(step: Step, target: StalkerDecision["target_stimulus"]): StalkerDecision {
  if (step.kind === "test") {
    return {
      action: "TEST_SPIKED_DOOR",
      target_stimulus: target,
      acoustic_cue: "DOOR_SLAM",
      reasoning_trace: "The way is barred. Slam the spiked door once, then look for another opening.",
    };
  }
  if (step.kind === "hold") {
    return {
      action: "HOLD_LISTEN",
      target_stimulus: target,
      acoustic_cue: "SILENT_LISTEN",
      reasoning_trace: "No open step toward the strongest stimulus.",
    };
  }
  const action = `STEP_${step.dir === "N" ? "NORTH" : step.dir === "S" ? "SOUTH" : step.dir === "E" ? "EAST" : "WEST"}` as StalkerDecision["action"];
  return {
    action,
    target_stimulus: target,
    acoustic_cue: target === "HAMMER_VIBRATION" ? "HEAVY_STRIDE" : "CAUTIOUS_STALK",
    reasoning_trace: `Step ${step.dir} toward ${target}.`,
  };
}

export function decisionIsValid(state: GameState, raw: unknown): raw is StalkerDecision {
  if (!raw || typeof raw !== "object") return false;
  const d = raw as Partial<StalkerDecision>;
  const actions = ["STEP_NORTH", "STEP_SOUTH", "STEP_EAST", "STEP_WEST", "TEST_SPIKED_DOOR", "HOLD_LISTEN"];
  const targets = ["HAMMER_VIBRATION", "ACTIVE_TORCH_HEAT", "EMBER_HEAT", "CLEARED_CORRIDOR_PATROL", "NONE"];
  const cues = ["HEAVY_STRIDE", "CAUTIOUS_STALK", "DOOR_SLAM", "SILENT_LISTEN"];
  if (!d.action || !actions.includes(d.action)) return false;
  if (!d.target_stimulus || !targets.includes(d.target_stimulus)) return false;
  if (!d.acoustic_cue || !cues.includes(d.acoustic_cue)) return false;
  if (typeof d.reasoning_trace !== "string") return false;
  if (d.action === "HOLD_LISTEN") return true;
  if (d.action === "TEST_SPIKED_DOOR") {
    return DIRS.some((dir) => {
      const n = neighbor(state.stalker.x, state.stalker.y, dir);
      return inBounds(state, n.x, n.y) && isSpiked(state, n.x, n.y);
    });
  }
  const dir = STEP_TO_DIR[d.action];
  const n = neighbor(state.stalker.x, state.stalker.y, dir);
  return passable(state, n.x, n.y);
}

export function applyStalkerAction(state: GameState, decision: StalkerDecision): "thud" | "break" | null {
  if (decision.action === "HOLD_LISTEN") return null;
  if (decision.action === "TEST_SPIKED_DOOR") {
    const door = DIRS.map((dir) => neighbor(state.stalker.x, state.stalker.y, dir)).find(
      (n) => inBounds(state, n.x, n.y) && isSpiked(state, n.x, n.y),
    );
    if (!door) return null;
    const id = keyOf(door.x, door.y);
    const hits = (state.spikeHits[id] ?? 0) + 1;
    state.spikeHits[id] = hits;
    if (hits < 2) return "thud";
    state.spiked = state.spiked.filter((tile) => tile !== id);
    delete state.spikeHits[id];
    return "break";
  }
  const dir = STEP_TO_DIR[decision.action];
  const n = neighbor(state.stalker.x, state.stalker.y, dir);
  if (!passable(state, n.x, n.y)) return null;
  state.stalker.x = n.x;
  state.stalker.y = n.y;
  return null;
}

export function exitReachable(state: GameState): boolean {
  const start = keyOf(state.player.x, state.player.y);
  const seen = new Set<string>([start]);
  const queue = [{ x: state.player.x, y: state.player.y }];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (state.tiles[cur.y][cur.x] === "stairs") return true;
    for (const dir of DIRS) {
      const n = neighbor(cur.x, cur.y, dir);
      const id = keyOf(n.x, n.y);
      if (seen.has(id) || !passable(state, n.x, n.y)) continue;
      seen.add(id);
      queue.push(n);
    }
  }
  return false;
}

export function visibleTiles(state: GameState): Set<string> {
  const radius = state.player.lit ? state.visionRadius : 1;
  const out = new Set<string>();
  const queue = [{ x: state.player.x, y: state.player.y, d: 0 }];
  out.add(keyOf(state.player.x, state.player.y));
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.d >= radius) continue;
    for (const dir of DIRS) {
      const n = neighbor(cur.x, cur.y, dir);
      const id = keyOf(n.x, n.y);
      if (!inBounds(state, n.x, n.y) || out.has(id)) continue;
      const tile = state.tiles[n.y][n.x];
      if (tile === "wall") {
        out.add(id);
        continue;
      }
      out.add(id);
      queue.push({ x: n.x, y: n.y, d: cur.d + 1 });
    }
  }
  return out;
}

export function footstepCue(distance: number, cueRadius: number): string | null {
  if (distance <= 0) return "(( !!! ))";
  if (distance === 1) return "(( !!! ))";
  if (distance <= 3) return "(( !! ))";
  if (distance <= cueRadius) return "(( ! ))";
  return null;
}

export function remember(state: GameState, payload: BoundedPayload): void {
  const top = payload.stimuli[0];
  if (!top) return;
  state.memory.push({
    turn: state.turn,
    stimulus_type: top.type,
    relative_direction: compass(top.dx, top.dy),
    distance: top.distance,
  });
  state.memory = state.memory.slice(-3);
}
