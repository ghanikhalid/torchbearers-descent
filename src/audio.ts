import type { Sfx } from "./engine/types";

let ctx: AudioContext | undefined;

function audio(): AudioContext {
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

const TONE: Record<Sfx, { freq: number; dur: number; type: OscillatorType; gain: number }> = {
  step: { freq: 140, dur: 0.07, type: "square", gain: 0.04 },
  clang: { freq: 880, dur: 0.16, type: "square", gain: 0.07 },
  thud: { freq: 70, dur: 0.22, type: "square", gain: 0.1 },
  light: { freq: 520, dur: 0.1, type: "square", gain: 0.05 },
  hiss: { freq: 240, dur: 0.18, type: "sawtooth", gain: 0.03 },
  win: { freq: 660, dur: 0.28, type: "square", gain: 0.06 },
  lose: { freq: 55, dur: 0.4, type: "square", gain: 0.08 },
};

export function playSfx(names: Sfx[]): void {
  if (names.length === 0) return;
  const context = audio();
  let when = context.currentTime;
  for (const name of names) {
    const tone = TONE[name];
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = tone.type;
    osc.frequency.value = tone.freq;
    gain.gain.setValueAtTime(tone.gain, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + tone.dur);
    osc.connect(gain).connect(context.destination);
    osc.start(when);
    osc.stop(when + tone.dur + 0.02);
    when += tone.dur * 0.6;
  }
}
