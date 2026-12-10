import { nibbles, SHADOW, since, sounding, type Machine } from './machine';
import { click, dialTone, key, type Sound } from './synth';

// A payphone. Payphones told the exchange what you had paid by beeping down the
// line: five quick beeps of 1700 and 2200 Hz were a quarter. So a coin drops and
// is counted before every song, and the song's tune is dialled beneath the data,
// one key to a note.

const LINE = '#14161a';
const BODY = '#343a43';
const STEEL = '#c5ccd3';
const STEEL_HI = '#f0f4f7';
const STEEL_LO = '#8d97a1';
const STEEL_DEEP = '#5d6770';
const GOLD = '#ffd24a';

const coin = (i: number): Sound => ({ t: 0.16 + i * 0.066, d: 0.035, kind: 'coin', hz: [1700, 2200], level: 0.12, n: 7 + (i % 2) * 2 });

export const payphone: Machine = {
  id: 'payphone',
  name: 'Payphone',
  mouth: [17, 16], // the handset's earpiece, lifted

  intro: () => ({ sounds: [click(0), dialTone(0.06, 0.5)], seconds: 0.62 }),

  lead: () => ({
    sounds: [{ t: 0, d: 0.14, kind: 'clink', hz: [3136, 4186], level: 0.07, ring: 30 }, ...[0, 1, 2, 3, 4].map(coin)],
    seconds: 0.62,
  }),

  // The twelve keys stand in for the twelve steps of the tune's scale: a higher note, a higher key.
  under: (notes) => notes.map(({ t, degree }) => key(t, degree, 0.11, 0.04)),

  caught: { sounds: [{ t: 0, d: 0.9, kind: 'bell', hz: [1865, 2793, 4660], level: 0.09, ring: 5 }], seconds: 0.9 },

  draw(px, s) {
    const playing = s.t >= 0;
    const bars = nibbles(s);
    const pressed = sounding(s, 'key')?.n;
    const drop = since(s, 'clink');

    px.r(22, 67, 48, 1, SHADOW);
    px.r(26, 68, 40, 1, SHADOW);
    // The housing, and the sign across its top.
    px.box(26, 4, 40, 63, LINE, BODY);
    px.r(27, 5, 38, 1, '#525a66');
    px.r(27, 5, 1, 61, '#525a66');
    px.r(63, 6, 2, 60, '#22262c');
    px.r(28, 7, 36, 9, s.on ? '#2c6fdb' : '#234f96');
    px.r(28, 7, 36, 1, s.on ? '#6ea2f5' : '#2c6fdb');
    px.text(37, 9, 'PHONE', s.on ? '#ffffff' : '#a9bfe6');
    // The steel face: a small display, the coin slot, the keys.
    px.r(29, 18, 34, 29, STEEL);
    px.r(29, 18, 34, 1, STEEL_HI);
    px.r(29, 18, 1, 29, STEEL_HI);
    px.r(62, 19, 1, 28, STEEL_LO);
    px.r(30, 46, 33, 1, STEEL_LO);
    px.r(31, 20, 21, 7, LINE);
    px.r(32, 21, 19, 5, s.on ? '#a9b78b' : '#7f8a6a');
    if (bars) bars.forEach((n, i) => px.r(33 + i * 3, 25 - Math.floor(n / 4), 2, 1 + Math.floor(n / 4), '#2f3a22'));
    else if (s.on) px.text(38, 21, '21', '#2f3a22');
    px.r(55, 20, 6, 8, STEEL_LO);
    px.r(55, 20, 6, 1, STEEL_HI);
    px.r(56, 21, 4, 6, '#22262c');
    px.r(58, 22, 1, 4, sounding(s, 'coin') ? GOLD : LINE);
    for (let k = 0; k < 12; k++) {
      const x = 32 + (k % 3) * 7;
      const y = 30 + Math.floor(k / 3) * 4;
      if (k === pressed) {
        px.r(x, y, 5, 1, STEEL_LO);
        px.r(x, y + 1, 5, 2, GOLD);
      } else {
        px.r(x, y, 5, 2, '#f1f3f5');
        px.r(x, y + 2, 5, 1, '#a4adb6');
      }
    }
    px.box(55, 31, 6, 6, STEEL_DEEP, STEEL_HI);
    px.r(54, 39, 8, 6, '#f4c430');
    px.r(55, 40, 6, 1, '#8a6d10');
    px.r(55, 42, 4, 1, '#8a6d10');
    // The vault below: the coin return and the lock.
    px.r(29, 48, 34, 17, STEEL_LO);
    px.r(29, 48, 34, 1, STEEL);
    px.r(62, 49, 1, 16, STEEL_DEEP);
    px.box(32, 52, 12, 10, LINE, '#22262c');
    px.r(33, 53, 10, 3, STEEL_DEEP);
    px.r(33, 53, 10, 1, STEEL);
    px.disc(54, 57, 2, STEEL_DEEP);
    px.p(54, 57, LINE);
    // The handset on its hook; lifted while the phone is in use.
    const hx = 12;
    const hy = playing ? 12 : 16;
    px.r(22, 24, 5, 2, STEEL);
    px.r(22, 26, 5, 1, STEEL_LO);
    px.path([[hx + 5, hy + 34], [hx + 5, 58], [hx + 8, 62], [22, 63], [26, 60]], STEEL, STEEL_DEEP);
    px.r(hx + 2, hy + 8, 7, 18, LINE);
    px.r(hx + 3, hy + 8, 5, 18, '#2a2e35');
    px.r(hx + 3, hy + 8, 1, 18, '#59616d');
    for (const y of [hy, hy + 25]) {
      px.box(hx, y, 11, 9, LINE, '#2a2e35');
      px.r(hx + 1, y + 1, 1, 7, '#59616d');
      px.p(hx + 4, y + 4, LINE);
      px.p(hx + 6, y + 4, LINE);
    }
    if (playing && sounding(s, 'dial', 'coin', 'key')) {
      px.path([[hx - 2, hy + 2], [hx - 5, hy]], LINE);
      px.path([[hx - 2, hy + 5], [hx - 6, hy + 5]], LINE);
    }
    // A coin on its way into the slot.
    if (drop < 0.16) {
      const y = 1 + Math.round((drop / 0.16) * 18);
      px.disc(58, y, 2, GOLD);
      px.p(57, y - 1, '#fff3b0');
      px.p(59, y + 1, '#b8860b');
    }
  },
};
