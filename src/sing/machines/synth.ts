// The machines' noises, made here from tones and hiss, not recorded: dial
// tones, touch-tones, coin beeps, a beeper, clicks. A machine says what it plays
// as a list of sounds; the list is rendered to samples for the speaker, and the
// same list tells the machine's picture what is sounding at any moment.

export type Kind =
  | 'hook' // a handset or a relay clicking
  | 'dial' // dial tone
  | 'key' // a touch-tone
  | 'clink' // a coin against metal
  | 'coin' // the beeps that count a coin down the line
  | 'bell'
  | 'answer' // the far modem's whistle
  | 'bong' // the two modems trading tones
  | 'hiss'
  | 'carrier' // a modem's carrier, stepping between tones
  | 'beep' // a computer's speaker
  | 'spin' // a disk drive's motor
  | 'step'; // and its head moving a track

export interface Sound {
  t: number; // seconds from the start of what is played
  d: number; // how long it lasts
  kind: Kind;
  hz?: number[]; // tones, sounding together
  level?: number; // of full scale, each tone
  square?: number; // a square wave on hz[0] instead, with overtones up to this many Hz
  noise?: [number, number]; // hiss between these two frequencies
  ring?: number; // dies away this fast instead of holding
  n?: number; // which key or scale degree, 0 to 11, for the picture
}

// Touch-tones: each key is one tone from its row and one from its column. Twelve keys,
// 1 2 3 / 4 5 6 / 7 8 9 / * 0 #, numbered 0 to 11 from the top left. All of it is under
// 1.5 kHz, below the song's data.
const ROWS = [697, 770, 852, 941];
const COLS = [1209, 1336, 1477];
export const key = (t: number, n: number, d: number, level: number): Sound => ({ t, d, kind: 'key', hz: [ROWS[Math.floor(n / 3)]!, COLS[n % 3]!], level, n });
// The key a digit is on: 1 to 9 in order, and 0 in the middle of the bottom row.
export const digitKey = (digit: number) => (digit === 0 ? 10 : digit - 1);

export const dialTone = (t: number, d: number): Sound => ({ t, d, kind: 'dial', hz: [350, 440], level: 0.07 });
export const click = (t: number): Sound => ({ t, d: 0.03, kind: 'hook', noise: [700, 3200], level: 0.3, ring: 120 });

export const shift = (sounds: Sound[], by: number): Sound[] => sounds.map((s) => ({ ...s, t: s.t + by }));

// One low-pass or high-pass stage (a biquad, Butterworth), run over `x` in place.
function filter(x: Float32Array, rate: number, hz: number, high: boolean) {
  const w = (2 * Math.PI * Math.min(hz, rate * 0.45)) / rate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / Math.SQRT2;
  const a0 = 1 + alpha;
  const b1 = (high ? -(1 + cos) : 1 - cos) / a0;
  const b0 = Math.abs(b1) / 2;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    const y = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
}

// Hiss between two frequencies, peaking at 1. Seeded, so a sound is the same every time.
function hiss(length: number, rate: number, [low, high]: [number, number], seed: number): Float32Array {
  const x = new Float32Array(length);
  let s = seed >>> 0 || 1;
  for (let i = 0; i < length; i++) x[i] = ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;
  for (let pass = 0; pass < 2; pass++) {
    filter(x, rate, low, true);
    filter(x, rate, high, false);
  }
  let peak = 1e-9;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  return x.map((v) => v / peak);
}

// The sounds as samples, `seconds` long.
export function render(sounds: Sound[], rate: number, seconds: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(seconds * rate));
  for (const s of sounds) {
    const start = Math.round(s.t * rate);
    const length = Math.min(Math.round(s.d * rate), out.length - start);
    if (length <= 0) continue;
    const level = s.level ?? 0.1;
    // A few milliseconds in and out, so nothing starts or stops with a click.
    const shape = Float32Array.from({ length }, (_, i) => {
      const t = i / rate;
      return Math.max(0, Math.min(1, t / 0.004, (s.d - t) / 0.006)) * (s.ring ? Math.exp(-t * s.ring) : 1);
    });
    if (s.noise) {
      const x = hiss(length, rate, s.noise, Math.round(s.t * 1000) + s.kind.length);
      for (let i = 0; i < length; i++) out[start + i]! += level * shape[i]! * x[i]!;
    }
    // A square wave is its odd overtones, each quieter than the last; stopping at `square` keeps it out of the data's band.
    const tones: [number, number][] = s.square ? Array.from({ length: Math.ceil(s.square / (2 * s.hz![0]!)) }, (_, k) => [s.hz![0]! * (2 * k + 1), 1 / (2 * k + 1)]) : (s.hz ?? []).map((hz) => [hz, 1]);
    for (const [hz, part] of tones) {
      if (s.square && hz > s.square) continue;
      const step = (2 * Math.PI * hz) / rate;
      for (let i = 0; i < length; i++) out[start + i]! += level * part * shape[i]! * Math.sin(step * i);
    }
  }
  return out;
}
