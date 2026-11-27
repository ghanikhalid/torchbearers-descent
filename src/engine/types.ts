export type Tile = "wall" | "floor" | "door" | "stairs";
export type Dir = "N" | "S" | "E" | "W";
export type Mode = "LIVE_AGENT" | "DETERMINISTIC_FALLBACK" | "STATIC_BASELINE";
export type Status = "playing" | "won" | "lost" | "sealed";
export type StimulusType = "HAMMER_VIBRATION" | "ACTIVE_TORCH_HEAT" | "EMBER_HEAT";
export type Sfx = "step" | "clang" | "thud" | "light" | "hiss" | "win" | "lose";

export interface Room {
  name: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface MapFile {
  id: string;
  title: string;
  blurb: string;
  startFuel: number;
  spares: number;
  spikes: number;
  rows: string[];
  rooms: Room[];
}

export interface Stimulus {
  type: StimulusType;
  dx: number;
  dy: number;
  distance: number;
}

export interface MemoryEvent {
  turn: number;
  stimulus_type: string;
  relative_direction: string;
  distance: number;
}

export interface BoundedPayload {
  turn: number;
  adjacent: { dir: Dir; passable: boolean; spiked: boolean }[];
  blocked_directions: Dir[];
  stimuli: Stimulus[];
  memory: MemoryEvent[];
}

export type StalkerAction =
  | "STEP_NORTH"
  | "STEP_SOUTH"
  | "STEP_EAST"
  | "STEP_WEST"
  | "TEST_SPIKED_DOOR"
  | "HOLD_LISTEN";

export interface StalkerDecision {
  action: StalkerAction;
  target_stimulus: StimulusType | "CLEARED_CORRIDOR_PATROL" | "NONE";
  acoustic_cue: "HEAVY_STRIDE" | "CAUTIOUS_STALK" | "DOOR_SLAM" | "SILENT_LISTEN";
  reasoning_trace: string;
}

export interface Trace {
  turn_id: number;
  bounded_sensory_payload: BoundedPayload | null;
  agent_raw_response: unknown;
  validator_passed: boolean;
  fallback_triggered: boolean;
  fallback_reason: string | null;
  latency_ms: number;
  tokens_used: number;
  estimated_cost_usd: number;
  stalker_action: string;
}

export interface Ember {
  x: number;
  y: number;
  turns: number;
}

export interface Pickup {
  x: number;
  y: number;
  kind: "torch" | "spike";
}

export interface GameState {
  id: string;
  title: string;
  tiles: Tile[][];
  width: number;
  height: number;
  rooms: Room[];
  player: { x: number; y: number; spares: number; fuel: number; lit: boolean; spikes: number };
  stalker: { x: number; y: number };
  embers: Ember[];
  pickups: Pickup[];
  spiked: string[];
  spikeHits: Record<string, number>;
  trail: { x: number; y: number }[];
  seen: string[];
  turn: number;
  mode: Mode;
  status: Status;
  message: string;
  sense: string;
  sfx: Sfx[];
  memory: MemoryEvent[];
  sessionCost: number;
  spikeRing: { x: number; y: number } | null;
  lastTrace: Trace | null;
  torchCapacity: number;
  emberDuration: number;
  sensoryRadius: number;
  visionRadius: number;
  cueRadius: number;
  configVersion: string;
  buildVersion: string;
}

export type PlayerAction =
  | { type: "move"; dir: Dir }
  | { type: "wait" }
  | { type: "light" }
  | { type: "extinguish" }
  | { type: "spike"; dir: Dir };

export interface ModelResult {
  decision: StalkerDecision;
  latency_ms: number;
  tokens_used: number;
  estimated_cost_usd: number;
  raw: unknown;
}

export type Decider = (payload: BoundedPayload, signal: AbortSignal) => Promise<ModelResult>;

export interface TurnOptions {
  decide?: Decider;
  timeoutMs?: number;
  forceTimeout?: boolean;
}
