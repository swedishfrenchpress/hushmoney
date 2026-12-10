import { degreeHz } from '../../melody';
import { BEIGE, LAMP, nibbles, SHADOW, sounding, type Machine } from './machine';
import type { Sound } from './synth';

// A home computer of the late seventies. It beeps, its disk drive grinds, and it
// plays the song's tune on its one-bit speaker, an octave down so the buzz of a
// square wave fits under the data. Its screen draws each beat's six tones as bars.

const { line, hi, top, face, low, deep } = BEIGE;
const BEZEL = '#4a4034';
const GLOW = '#66ff7f';

const beep = (t: number, d: number, hz: number, n?: number): Sound => ({ t, d, kind: 'beep', hz: [hz], square: 5000, level: 0.085, n });
const step = (t: number): Sound => ({ t, d: 0.02, kind: 'step', noise: [400, 2600], level: 0.28, ring: 160 });
const spin = (t: number, d: number): Sound => ({ t, d, kind: 'spin', noise: [90, 320], level: 0.08 });

export const computer: Machine = {
  id: 'computer',
  name: 'Computer',
  mouth: [40, 50], // the little speaker inside the case

  intro: () => ({
    sounds: [beep(0.02, 0.1, 1000, 8), spin(0.16, 0.84), ...Array.from({ length: 9 }, (_, i) => step(0.22 + i * 0.04)), step(0.68), step(0.78), step(0.88)],
    seconds: 1.02,
  }),

  lead: () => ({ sounds: [spin(0, 0.36), step(0.03), step(0.11), step(0.19), step(0.27), beep(0.38, 0.07, 1000, 8)], seconds: 0.58 }),

  under: (notes) => notes.map(({ t, degree }): Sound => ({ t, d: 0.15, kind: 'beep', hz: [degreeHz(degree) / 2], square: 1700, level: 0.05, n: degree })),

  caught: { sounds: [beep(0, 0.09, 660), beep(0.11, 0.14, 990)], seconds: 0.3 },

  draw(px, s) {
    const playing = s.t >= 0;
    const bars = nibbles(s);
    const busy = playing && !!sounding(s, 'spin', 'step');

    px.r(3, 67, 75, 1, SHADOW);
    px.r(6, 68, 69, 1, SHADOW);
    // The monitor.
    px.box(6, 5, 42, 35, line, face);
    px.r(7, 6, 40, 1, hi);
    px.r(7, 6, 1, 33, hi);
    px.r(46, 7, 1, 32, low);
    px.r(8, 38, 39, 1, low);
    px.box(9, 8, 36, 26, deep, BEZEL);
    px.r(11, 10, 32, 22, s.on ? '#0c2a14' : '#1c211d');
    for (const [x, y] of [[11, 10], [42, 10], [11, 31], [42, 31]] as const) px.p(x, y, BEZEL);
    px.r(36, 35, 2, 2, deep);
    px.r(40, 35, 2, 2, deep);
    px.p(12, 36, s.on ? LAMP.red : LAMP.redOff);
    if (s.on) {
      px.r(13, 11, 3, 1, '#1f4a2a'); // the room, in the glass
      if (bars) bars.forEach((n, i) => px.r(13 + i * 5, 30 - 2 - n, 4, 2 + n, GLOW));
      else if (playing) {
        px.text(13, 12, 'LOAD', GLOW);
        px.text(13, 18, '.'.repeat(1 + (Math.floor(s.t * 6) % 4)), GLOW);
      } else {
        px.text(13, 12, 'HUSH', GLOW);
        px.text(13, 18, 'READY', GLOW);
        px.text(13, 24, ']', GLOW);
        if (Math.floor(s.clock * 2.5) % 2 === 0) px.r(17, 24, 3, 5, GLOW);
      }
    }
    // The disk drive beside it.
    px.box(51, 22, 23, 20, line, face);
    px.r(52, 23, 21, 1, hi);
    px.r(72, 24, 1, 17, low);
    px.r(53, 26, 19, 13, '#3a3226');
    px.r(55, 31, 15, 1, '#0f0d0b');
    px.r(60, 29, 5, 5, '#5a4a3a');
    px.r(60, 29, 5, 1, '#7a6a56');
    px.r(55, 35, 2, 2, busy ? LAMP.red : LAMP.redOff);
    px.r(63, 36, 7, 1, '#7a6a56');
    // The case they stand on: its lid, then the keyboard.
    px.r(8, 41, 64, 1, line);
    px.r(18, 40, 18, 2, deep);
    for (let k = 0; k < 6; k++) {
      px.r(7 - k, 42 + k, 66 + 2 * k, 1, k ? top : hi);
      px.p(7 - k, 42 + k, line);
      px.p(72 + k, 42 + k, line);
    }
    for (let i = 0; i < 5; i++) px.r(52 + i * 4, 45, 2, 1, deep);
    px.box(1, 48, 78, 19, line, face);
    px.r(2, 48, 76, 1, hi);
    px.r(2, 63, 76, 3, low);
    px.r(6, 51, 56, 10, deep);
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 13; i++) {
        px.r(7 + row + i * 4, 52 + row * 3, 3, 2, '#4a3f33');
        px.r(7 + row + i * 4, 52 + row * 3, 3, 1, '#6e5f4e');
      }
    }
    ['#62c554', '#f6c844', '#ee6a3b', '#5b8de0'].forEach((color, i) => px.r(66 + i * 2, 52, 2, 2, color));
    px.p(67, 58, s.on ? LAMP.green : LAMP.greenOff);
    px.r(69, 58, 4, 1, deep);
    px.r(6, 67, 5, 1, line);
    px.r(69, 67, 5, 1, line);
  },
};
