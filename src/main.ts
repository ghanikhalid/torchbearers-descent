import "./style.css";
import ossuary from "./content/ossuary.json";
import proof from "./content/proof.json";
import { playSfx } from "./audio";
import { createGame, cueGlyph, roomName, takeTurn } from "./engine/game";
import { keyOf, manhattan, visibleTiles } from "./engine/sensory";
import type { Dir, GameState, MapFile, Mode, ModelResult, PlayerAction } from "./engine/types";

const maps: Record<string, MapFile> = {
  proof: proof as MapFile,
  ossuary: ossuary as MapFile,
};

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("Missing #app");
const app: HTMLElement = root;

let game: GameState | null = null;
let armed = false;
let busy = false;
let listening = false;
let debug = false;
let forceTimeout = false;
const traces: unknown[] = [];

const DIRS: Record<string, Dir> = {
  ArrowUp: "N",
  ArrowDown: "S",
  ArrowLeft: "W",
  ArrowRight: "E",
  w: "N",
  a: "W",
  s: "S",
  d: "E",
};

function esc(value: string): string {
  return value.replace(/[&<>]/g, (ch) => (ch === "&" ? "&amp;" : ch === "<" ? "&lt;" : "&gt;"));
}

async function decide(payload: unknown, signal: AbortSignal): Promise<ModelResult> {
  const response = await fetch("/api/stalker-turn", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  const json = (await response.json()) as ModelResult & { error?: string; detail?: string };
  if (!response.ok) {
    const detail = json.detail && json.detail !== json.error ? json.detail : "";
    const reason = detail ? `${json.error || "request_failed"}: ${detail}` : json.error || "request_failed";
    throw Object.assign(new Error(reason), { code: reason });
  }
  return json;
}

function render(): void {
  if (!game) {
    app.innerHTML = titleScreen();
    return;
  }
  app.innerHTML = playScreen(game);
  if (debug) {
    const panel = document.createElement("aside");
    panel.className = "debug";
    panel.innerHTML = debugPanel();
    app.append(panel);
    panel.querySelector<HTMLButtonElement>("[data-force]")?.addEventListener("click", () => {
      forceTimeout = true;
    });
    panel.querySelector<HTMLButtonElement>("[data-copy]")?.addEventListener("click", () => {
      const text = JSON.stringify(game?.lastTrace ?? {}, null, 2);
      void navigator.clipboard?.writeText(text);
    });
  }
}

function titleScreen(): string {
  return `<main class="title">
    <p class="badge">GATE 2 PROTOTYPE // AI IN PRACTICE</p>
    <h1>TORCHBEARER'S<br>DESCENT</h1>
    <p class="x">Ration torches and door spikes through a pitch-black crypt while something hunts you along the path you already cleared.</p>
    <div class="choices">
      <button data-start="proof:LIVE_AGENT"><strong>LIVE STALKER</strong><span>The bent four-room floor. Gemini hunts your torch, your ember, and the clang of a spike. A spiked door holds for two hits, then breaks.</span></button>
      <button class="static" data-start="proof:STATIC_BASELINE"><strong>STATIC SPAWNS</strong><span>The same bent floor. The creature never leaves its tile, so heat and hammer noise do nothing. This is the scripted baseline.</span></button>
      <button data-start="ossuary:LIVE_AGENT"><strong>OSSUARY — LIVE</strong><span>Six rooms. A straight hall, plus a spare torch and a spare spike off to the side. Gemini hunts, and a door still breaks on the second thud.</span></button>
      <button class="static" data-start="ossuary:STATIC_BASELINE"><strong>OSSUARY — STATIC</strong><span>The six-room floor with the hunter frozen. The side rooms still hold their pickups. Cleared ground stays safe.</span></button>
    </div>
    ${controlsList()}
    <p class="build">Build v0.2.0-g2 · config 0.2.0-g2</p>
  </main>`;
}

function playScreen(state: GameState): string {
  const visible = visibleTiles(state);
  const cue = cueGlyph(state);
  const dx = state.stalker.x - state.player.x;
  const dy = state.stalker.y - state.player.y;
  const side = !cue ? "" : Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "east" : "west") : dy > 0 ? "south" : "north";
  const current = roomName(state);
  const pips = Array.from({ length: state.torchCapacity }, (_, i) => {
    const on = state.player.lit && i < state.player.fuel;
    const low = on && state.player.fuel <= 3;
    return `<b class="${on ? "on" : ""} ${low ? "low" : ""}"></b>`;
  }).join("");
  const rooms = state.rooms
    .map((room) => {
      const here = room.name === current;
      const seen = seenRoom(state, room.x0, room.y0, room.x1, room.y1);
      return `<i class="${here ? "now" : seen ? "seen" : ""}" title="${esc(room.name)}"></i>`;
    })
    .join("");
  const cells: string[] = [];
  for (let y = 0; y < state.height; y += 1) {
    for (let x = 0; x < state.width; x += 1) {
      cells.push(cellHtml(state, x, y, visible));
    }
  }
  const ended = state.status !== "playing";
  return `<div class="shell">
    <header class="hud">
      <div>
        <p class="hud-label" id="room-label">${esc(current.toUpperCase())}</p>
        <div class="room-pips">${rooms}</div>
      </div>
      <div class="inv">
        <div class="counter">FUEL <span class="pips">${pips}</span></div>
        <div class="counter">SPIKE ${String(state.player.spikes).padStart(2, "0")}</div>
        <div class="counter turn">TURN ${String(state.turn).padStart(2, "0")}</div>
      </div>
      <div>
        <p class="hud-label">${esc(callLabel(state))}</p>
        <p class="sense ${cue ? "" : "quiet"}">${esc(listening ? "The crypt listens..." : state.sense)}</p>
      </div>
    </header>
    <div class="stage">
      <div class="frame">
        <div class="board ${side}" style="--cols:${state.width}">${cells.join("")}</div>
      </div>
      <p class="log">${esc(armed ? "CHOOSE A DIRECTION TO SPIKE" : state.message)}</p>
      ${controlsList()}
    </div>
    ${ended ? endCard(state) : ""}
  </div>`;
}

function seenRoom(state: GameState, x0: number, y0: number, x1: number, y1: number): boolean {
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      if (state.seen.includes(keyOf(x, y))) return true;
    }
  }
  return false;
}

function cellHtml(state: GameState, x: number, y: number, visible: Set<string>): string {
  const id = keyOf(x, y);
  const tile = state.tiles[y][x];
  const canSee = visible.has(id);
  const remembered = state.seen.includes(id);
  const classes = ["cell", tile];
  if (canSee) classes.push("lit");
  else if (remembered) classes.push("seen");
  if (canSee && manhattan(x, y, state.player.x, state.player.y) === state.visionRadius) classes.push("dimmer");
  const ring = state.spikeRing && manhattan(x, y, state.spikeRing.x, state.spikeRing.y) <= state.sensoryRadius;
  if (ring && tile !== "wall") classes.push("ring");
  const layers: string[] = [];
  const playerHere = state.player.x === x && state.player.y === y;
  const stalkerHere = state.stalker.x === x && state.stalker.y === y;
  const ember = state.embers.find((item) => item.x === x && item.y === y);
  const pickup = state.pickups.find((item) => item.x === x && item.y === y);
  const show = canSee || remembered;
  if (show && tile === "wall") layers.push(sprite(10, 0));
  if (tile === "door") {
    if (state.spiked.includes(id)) {
      classes.push("spiked");
      if ((state.spikeHits[id] ?? 0) > 0) classes.push("cracked");
      if (show) layers.push(sprite(7, 15));
    } else if (show) {
      layers.push(sprite(12, 0));
    }
  }
  if (show && tile === "stairs") {
    layers.push(sprite(0, 18));
    classes.push("stairs");
  }
  if (canSee && ember) {
    layers.push(sprite(14, 10));
    classes.push("ember");
  }
  if (canSee && pickup) {
    layers.push(sprite(pickup.kind === "torch" ? 43 : 5, pickup.kind === "torch" ? 3 : 15));
    classes.push("pickup");
  }
  if (canSee && stalkerHere && !playerHere) {
    layers.push(sprite(25, 5));
    classes.push("stalker");
  }
  if (playerHere) {
    layers.push(sprite(27, 2));
    classes.push("player");
  }
  if (!canSee && !remembered) layers.length = 0;
  return `<div class="${classes.join(" ")}">${layers.join("")}</div>`;
}

function sprite(column: number, row: number): string {
  return `<i class="sprite" style="--c:${column};--r:${row}"></i>`;
}

function controlsList(): string {
  return `<ul class="controls">
    <li><b>Move</b> Arrow keys or W A S D</li>
    <li><b>Wait and listen</b> Period, or Q</li>
    <li><b>Light a spare torch</b> R</li>
    <li><b>Drop the torch as an ember</b> E. This spends it.</li>
    <li><b>Spike the door you face</b> Space, then a direction</li>
    <li><b>See if Gemini answered</b> Backtick. Enter leaves the end card.</li>
  </ul>`;
}

function callLabel(state: GameState): string {
  if (state.mode === "STATIC_BASELINE") return `STATIC · ${state.buildVersion}`;
  const trace = state.lastTrace;
  if (!trace) return `LIVE · ${state.buildVersion}`;
  if (trace.fallback_triggered) return `FALLBACK · ${trace.fallback_reason ?? "acoustic"}`;
  if (trace.agent_raw_response) return "GEMINI · model chose this step";
  return "QUIET · Gemini was not called";
}

function endCard(state: GameState): string {
  const won = state.status === "won";
  const title = won ? "THE STAIRS" : state.status === "sealed" ? "SEALED IN" : "TAKEN";
  return `<div class="overlay"><article class="card ${won ? "won" : ""}">
    <h2>${title}</h2>
    <p>${esc(state.message)}</p>
    <p>Turns ${state.turn}. Torches left ${state.player.spares}. Spikes left ${state.player.spikes}.</p>
    <p class="help">Press Enter to return to the title.</p>
  </article></div>`;
}

function debugPanel(): string {
  const trace = game?.lastTrace;
  return `<h3>TURN TRACE</h3>
    <pre>${esc(JSON.stringify(trace ?? { note: "No turn yet." }, null, 2))}</pre>
    <button type="button" data-force>FORCE 1500ms TIMEOUT</button>
    <button type="button" data-copy>COPY TRACE</button>
    <p class="help">Session cost $${(game?.sessionCost ?? 0).toFixed(5)} · saved traces ${traces.length}</p>`;
}

async function act(action: PlayerAction): Promise<void> {
  if (!game || busy || game.status !== "playing") return;
  busy = true;
  listening = game.mode === "LIVE_AGENT";
  render();
  const timeout = forceTimeout;
  forceTimeout = false;
  game = await takeTurn(game, action, {
    decide,
    forceTimeout: timeout,
  });
  if (game.lastTrace) traces.push(game.lastTrace);
  listening = false;
  busy = false;
  playSfx(game.sfx);
  render();
}

function start(spec: string): void {
  const [mapId, mode] = spec.split(":");
  const map = maps[mapId];
  if (!map) return;
  game = createGame(map, mode as Mode);
  armed = false;
  traces.length = 0;
  render();
}

app.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-start]");
  if (!button?.dataset.start) return;
  start(button.dataset.start);
});

window.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  if (event.key === "`") {
    debug = !debug;
    event.preventDefault();
    render();
    return;
  }
  if (!game) return;
  if (event.key === "Enter" && game.status !== "playing") {
    game = null;
    render();
    return;
  }
  if (game.status !== "playing" || busy) return;
  const dir = DIRS[event.key];
  if (armed) {
    event.preventDefault();
    if (dir) {
      armed = false;
      void act({ type: "spike", dir });
    } else {
      armed = false;
      render();
    }
    return;
  }
  if (dir) {
    event.preventDefault();
    void act({ type: "move", dir });
    return;
  }
  if (event.key === " " || event.code === "Space") {
    event.preventDefault();
    armed = true;
    render();
    return;
  }
  if (event.key === "." || event.key === "q" || event.key === "Q") {
    void act({ type: "wait" });
    return;
  }
  if (event.key === "r" || event.key === "R") {
    void act({ type: "light" });
    return;
  }
  if (event.key === "e" || event.key === "E") {
    void act({ type: "extinguish" });
  }
});

render();
