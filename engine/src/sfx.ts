/** Tiny synthesized sound effects (no audio files, no licensing concerns). Silent when muted. */
let ctx: AudioContext | null = null;
let muted = true;

export function setSfxMuted(m: boolean) {
  muted = m;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', delay = 0, vol = 0.12, force = false) {
  if (muted && !force) return;
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch {
    /* audio unavailable — never block gameplay */
  }
}

export const sfx = {
  pickup: () => (tone(880, 0.09, 'triangle'), tone(1320, 0.12, 'triangle', 0.06)),
  deliver: () => (tone(660, 0.1, 'sine'), tone(990, 0.15, 'sine', 0.08)),
  wrong: () => tone(220, 0.18, 'sawtooth', 0, 0.06),
  rescue: () => (tone(523, 0.1, 'square', 0, 0.06), tone(784, 0.14, 'square', 0.08, 0.06)),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', i * 0.12)),
  talk: () => tone(600, 0.05, 'sine', 0, 0.05),
  tick: () => tone(1100, 0.05, 'square', 0, 0.04),
  timeUp: () => [523, 392, 262].forEach((f, i) => tone(f, 0.22, 'sawtooth', i * 0.14, 0.05)),
};

/** Settings → Sound test (DEV-018): plays a short jingle even when muted, to check speakers / HDMI / TV audio. */
export function soundTest() {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    /* no audio device */
  }
  [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', i * 0.16, 0.16, true));
}
