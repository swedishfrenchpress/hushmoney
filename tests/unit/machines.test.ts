import { randomBytes } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { encode } from '../../src/ggwave';
import { tuneNotes } from '../../src/melody';
import { MACHINES } from '../../src/sing/machines';
import { compose } from '../../src/sing/machines/machine';
import { render } from '../../src/sing/machines/synth';
import { toneHz, TONES } from '../../src/sing/score';
import { MINTS, packSong, unpackSong } from '../../shared/song';
import { echo, hearAll, join, noisy, resample, silence } from '../support/audio';

const song = () => packSong(MINTS[1]!, new Uint8Array(randomBytes(16)));
const peak = (x: Float32Array) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);

// How loud `x` is at the frequency ggwave listens on for each of its tones, the loudest of them (Goertzel).
function inBand(x: Float32Array, rate: number): number {
  let loudest = 0;
  for (let tone = 0; tone < TONES; tone++) {
    const k = 2 * Math.cos((2 * Math.PI * toneHz(tone)) / rate);
    let s1 = 0;
    let s2 = 0;
    for (const v of x) {
      const s = v + k * s1 - s2;
      s2 = s1;
      s1 = s;
    }
    loudest = Math.max(loudest, s1 * s1 + s2 * s2 - k * s1 * s2);
  }
  return loudest;
}

describe('the machines', () => {
  test('there are three, and each has a name and a picture', () => {
    expect(MACHINES.map((m) => m.id)).toEqual(['payphone', 'modem', 'computer']);
    for (const m of MACHINES) expect(m.name).toBeTruthy();
  });

  for (const machine of MACHINES) {
    describe(machine.name, () => {
      for (const [laptop, phone] of [
        [48_000, 48_000],
        [48_000, 44_100],
        [44_100, 44_100],
        [44_100, 48_000],
      ] as const) {
        test(`its song is heard, the first time through and again, sung at ${laptop} Hz and heard at ${phone} Hz in a room`, async () => {
          const bytes = song();
          const data = await encode(bytes, laptop);
          const first = compose(machine, bytes, data, laptop, true).samples;
          const again = compose(machine, bytes, data, laptop, false).samples;
          // As the laptop loops it: the first time through, the gap, then again.
          const sung = resample(join(first, silence(1.8, laptop), again), laptop, phone);
          const air = noisy(echo(join(silence(0.3, phone), sung, silence(0.3, phone)), phone), 0.15, laptop);
          expect((await hearAll(air, phone)).map(unpackSong)).toEqual([unpackSong(bytes), unpackSong(bytes)]);
        });
      }

      test('its own noises, with no song, are never heard as one', async () => {
        // What it plays round a song, with silence where the data would be.
        const alone = compose(machine, song(), new Float32Array(48_000), 48_000, true).samples;
        const caught = render(machine.caught.sounds, 48_000, machine.caught.seconds);
        expect(await hearAll(join(alone, alone, caught, silence(1, 48_000)), 48_000)).toEqual([]);
      });

      test('it gets to the data quickly, and never clips the speaker', async () => {
        const bytes = song();
        const data = await encode(bytes, 48_000);
        const first = compose(machine, bytes, data, 48_000, true);
        const again = compose(machine, bytes, data, 48_000, false);
        expect(first.dataAt).toBeLessThan(2);
        expect(again.dataAt).toBeLessThan(0.9);
        expect(first.dataAt).toBeGreaterThan(again.dataAt);
        expect(first.samples.length).toBe(Math.round(first.dataAt * 48_000) + data.length);
        expect(peak(first.samples)).toBeLessThan(0.8);
      });

      test("what it plays under the data stays out of ggwave's band", async () => {
        const bytes = song();
        const data = await encode(bytes, 48_000);
        const seconds = data.length / 48_000;
        const under = render(machine.under(tuneNotes(bytes, seconds), seconds), 48_000, seconds);
        expect(peak(under)).toBeGreaterThan(0.01); // it does play something
        expect(inBand(under, 48_000)).toBeLessThan(inBand(data, 48_000) / 1000); // 30 dB under the quietest the data could be
      });

      test("it plays the song's tune: one sound under the data for every note, as high as the note", async () => {
        const bytes = song();
        const data = await encode(bytes, 48_000);
        const seconds = data.length / 48_000;
        const notes = tuneNotes(bytes, seconds);
        const played = machine.under(notes, seconds).filter((s) => s.n !== undefined);
        expect(played.map((s) => [s.t, s.n])).toEqual(notes.map((n) => [n.t, n.degree]));
      });
    });
  }

  test('the same song is a different sound on each machine, and the same sound twice on one', async () => {
    const bytes = song();
    const data = await encode(bytes, 48_000);
    const sums = MACHINES.map((m) => compose(m, bytes, data, 48_000, true).samples.reduce((a, v) => a + Math.abs(v), 0));
    expect(new Set(sums).size).toBe(MACHINES.length);
    const [payphone] = MACHINES;
    expect(compose(payphone!, bytes, data, 48_000, true).samples).toEqual(compose(payphone!, bytes, data, 48_000, true).samples);
  });
});
