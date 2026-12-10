import { BEIGE, LAMP, nibbles, SHADOW, sounding, type Machine } from './machine';
import { click, dialTone, digitKey, key, type Sound } from './synth';

// A 56k modem. It picks up, dials seven digits of the song's own number, and the
// far end answers with its whistle; the data is the screech that follows. Its
// lights show the top bit of each of the six tones in every beat.

const { line, hi, top, face, low, deep } = BEIGE;
const GLASS = '#2b2622';
const CARRIER = [980, 1070, 1180, 1270, 1375, 1529, 1650]; // Hz: the tones the tune steps between, under the data

export const modem: Machine = {
  id: 'modem',
  name: 'Modem',
  mouth: [40, 40], // the speaker slots in its top

  intro: (bytes) => ({
    sounds: [click(0), dialTone(0.05, 0.3), ...Array.from(bytes.slice(1, 8), (b, i) => key(0.4 + i * 0.09, digitKey(b % 10), 0.055, 0.09))],
    seconds: 1.1,
  }),

  lead: () => ({
    sounds: [
      { t: 0, d: 0.3, kind: 'answer', hz: [2100], level: 0.1, n: 10 },
      { t: 0.33, d: 0.1, kind: 'bong', hz: [1375, 2002], level: 0.08, n: 6 },
      { t: 0.45, d: 0.1, kind: 'bong', hz: [1529, 2225], level: 0.08, n: 8 },
      { t: 0.58, d: 0.14, kind: 'hiss', noise: [400, 3400], level: 0.14 },
    ],
    seconds: 0.84,
  }),

  under: (notes, seconds) => [
    { t: 0, d: seconds, kind: 'hiss', noise: [300, 1000], level: 0.02 },
    ...notes.map(({ t, degree }): Sound => ({ t, d: 0.17, kind: 'carrier', hz: [CARRIER[Math.round((degree * 6) / 11)]!], level: 0.045, n: degree })),
  ],

  caught: { sounds: [click(0)], seconds: 0.05 },

  draw(px, s) {
    const playing = s.t >= 0;
    const bits = nibbles(s);
    const noise = playing && sounding(s, 'dial', 'key', 'answer', 'bong', 'hiss', 'carrier');

    px.r(3, 67, 74, 1, SHADOW);
    px.r(6, 68, 68, 1, SHADOW);
    // The phone cord, out of the back and away.
    px.path([[58, 33], [60, 28], [64, 25], [70, 25], [74, 28], [79, 28]], '#4a4a52');
    // The top, seen from a little above, with its speaker slots.
    px.r(10, 33, 60, 1, line);
    for (let k = 0; k < 12; k++) {
      const left = 9 - Math.floor(k / 2);
      const right = 70 + Math.floor(k / 2);
      px.r(left, 34 + k, right - left + 1, 1, k ? top : hi);
      px.p(left, 34 + k, line);
      px.p(right, 34 + k, line);
    }
    for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) px.r(24 + i * 5 - row, 37 + row * 3, 3, 1, deep);
    // The front.
    px.box(3, 46, 74, 21, line, face);
    px.r(4, 46, 72, 1, hi);
    px.r(4, 62, 72, 4, low);
    // The smoked window and its nine lights: power, off the hook, carrier, and six for the data.
    px.r(8, 50, 50, 8, GLASS);
    px.r(8, 50, 50, 1, '#1a1714');
    px.r(8, 57, 50, 1, '#4a4238');
    for (let i = 0; i < 9; i++) {
      const x = 11 + i * 5;
      const lit =
        i === 0 ? s.on
        : i === 1 ? playing
        : i === 2 ? !!bits || (!!sounding(s, 'answer', 'bong', 'hiss') && Math.floor(s.t * 16) % 2 === 0)
        : bits ? bits[i - 3]! >= 8
        : !!sounding(s, 'key') && (sounding(s, 'key')!.n! + i) % 3 === 0;
      const green = i === 0;
      px.r(x, 53, 3, 2, lit ? (green ? LAMP.green : LAMP.red) : green ? LAMP.greenOff : LAMP.redOff);
      if (lit) {
        px.p(x, 53, green ? '#e2ffe5' : LAMP.redHi);
        px.r(x - 1, 53, 1, 2, green ? '#2c7a38' : '#8a2a1c');
        px.r(x + 3, 53, 1, 2, green ? '#2c7a38' : '#8a2a1c');
      }
      px.r(x, 59, 2, 1, deep); // the label under it, too small to read
    }
    // A badge and the power switch.
    px.r(62, 50, 11, 3, low);
    px.r(63, 51, 5, 1, deep);
    px.box(63, 56, 9, 6, line, top);
    px.r(64, s.on ? 57 : 59, 7, 2, s.on ? hi : low);
    px.r(8, 67, 5, 1, line);
    px.r(67, 67, 5, 1, line);
    // While it makes a noise, three marks stand off the speaker.
    if (noise) {
      px.path([[17, 29], [14, 25]], line);
      px.path([[24, 28], [23, 23]], line);
      px.path([[31, 29], [33, 25]], line);
    }
  },
};
