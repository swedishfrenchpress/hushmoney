import { toneHz, type Beat } from './score';
import type { Play } from './machines/machine';

// The sound, drawn leaving the machine. Rings travel out from it at a steady
// speed, so what stands at any distance is what the speaker was playing that
// long ago: a loud moment is a strong ring, a quiet one a faint ring, silence
// none. Each ring is the real tones of that moment added together, slowed 600
// times so the eye can follow them: a dial tone makes broad bands, the data's
// six high tones a fine shimmer. Drawn in pixels the size of the machine's own.

const SLOWED = 600; // a tone of 3,000 Hz ripples five times a second
const SPEED = 260; // CSS pixels a second, outward
const RATE = 120; // how often a second the sound is worked out; the fastest ripple is under 11 a second
const FULL = 0.5; // the data at its loudest, of full scale
const CALM = 170; // CSS pixels at the foot of the canvas where the rings fade out, for the stave that runs there
const INK = [32, 32, 32];
const CREAM = [245, 255, 240];
// How solid a ring is drawn: still air, a faint crest, a strong one, a faint trough, a strong one.
const SOLID = [0, 70, 150, 18, 40];

// One time through the song as the rings see it: how far the air is pushed or pulled, 120 times a second.
function signal(play: Play, beats: Beat[], seconds: number): Float32Array {
  const out = new Float32Array(Math.ceil(seconds * RATE));
  const add = (t: number, d: number, hz: number[], level: number, ring = 0, hiss = false) => {
    let seed = Math.round(t * 1000) + 1;
    for (let i = Math.max(0, Math.ceil(t * RATE)); i < Math.min(out.length, (t + d) * RATE); i++) {
      const at = i / RATE - t;
      const fade = ring ? Math.exp(-at * ring) : 1;
      for (const f of hz) out[i]! += level * fade * Math.sin((2 * Math.PI * f * at) / SLOWED);
      if (hiss) out[i]! += level * fade * (((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31) - 1);
    }
  };
  for (const s of play.sounds) add(s.t, s.d, s.square ? [s.hz![0]!] : (s.hz ?? []), s.level ?? 0.1, s.ring, !!s.noise);
  // ggwave shares its loudness between the tones of a beat.
  beats.forEach((b, i) => add(b.t, (beats[i + 1]?.t ?? b.t + 0.13) - b.t, b.tones.map(toneHz), FULL / Math.max(1, b.tones.length)));
  // Quiet sounds are lifted a little, or only the data would show.
  return out.map((v) => Math.sign(v) * Math.min(1, Math.abs(v) / FULL) ** 0.6);
}

export class Waves {
  private loops: { at: number; seconds: number; signal: Float32Array }[] = [];
  private cell = 6; // CSS pixels to one of the drawing's
  private from = { x: 0.5, y: 0.5 }; // where the sound leaves from, in CSS pixels of the canvas
  private far: Uint16Array = new Uint16Array(0); // every pixel's distance from there, in pixels of the drawing
  private placed = '';
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    private canvas: HTMLCanvasElement,
    private clock: () => number,
  ) {
    if (!this.still) requestAnimationFrame(this.tick);
  }

  // The sound leaves the machine at (x, y), and the machine is drawn `cell` CSS pixels to one of its own.
  place(x: number, y: number, cell: number) {
    this.from = { x, y };
    this.cell = cell;
  }

  // One time through the song starts at clock time `at`. The time before is still on its way out, so it is kept.
  loop(at: number, play: Play, beats: Beat[], seconds: number) {
    this.loops = [...this.loops.slice(-1), { at, seconds, signal: signal(play, beats, seconds) }];
  }

  rest() {
    this.loops = [];
  }

  private tick = () => {
    requestAnimationFrame(this.tick);
    const w = Math.ceil(this.canvas.clientWidth / this.cell);
    const h = Math.ceil(this.canvas.clientHeight / this.cell);
    if (!w || !h) return; // not on the screen
    const g = this.canvas.getContext('2d')!;
    const placed = `${w} ${h} ${this.from.x} ${this.from.y} ${this.cell}`;
    if (placed !== this.placed) {
      this.placed = placed;
      this.canvas.width = w;
      this.canvas.height = h;
      this.far = new Uint16Array(w * h);
      const cx = this.from.x / this.cell;
      const cy = this.from.y / this.cell;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) this.far[y * w + x] = Math.round(Math.hypot(x + 0.5 - cx, y + 0.5 - cy));
    }
    if (!this.loops.length) return g.clearRect(0, 0, w, h);

    // The ring at each distance: 0 for still air, 1 and 2 for a crest, 3 and 4 for a trough, faint and strong.
    const now = this.clock();
    const reach = Math.hypot(w, h);
    const rings = new Uint8Array(Math.ceil(reach) + 2);
    for (let r = 0; r < rings.length; r++) {
      const left = now - (r * this.cell) / SPEED; // when the sound now at this distance was made
      let v = 0;
      for (const loop of this.loops) {
        const i = Math.floor((left - loop.at) * RATE);
        if (i >= 0 && i < loop.signal.length) v += loop.signal[i]!;
      }
      v *= Math.max(0, 1 - r / reach); // fainter with distance
      rings[r] = Math.abs(v) < 0.16 ? 0 : (v > 0 ? 1 : 3) + (Math.abs(v) > 0.45 ? 1 : 0);
    }
    const image = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const fade = Math.max(0, Math.min(1, ((h - y) * this.cell - CALM * 0.6) / (CALM * 0.4)));
      if (!fade) break; // nothing is drawn from here down
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const ring = rings[this.far[i]!]!;
        if (!ring) continue;
        const [red, green, blue] = ring < 3 ? CREAM : INK;
        image.data[i * 4] = red!;
        image.data[i * 4 + 1] = green!;
        image.data[i * 4 + 2] = blue!;
        image.data[i * 4 + 3] = SOLID[ring]! * fade;
      }
    }
    g.putImageData(image, 0, 0);
  };
}
