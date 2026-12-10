import { tuneNotes } from '../../melody';
import type { Beat } from '../score';
import type { Pixels } from './pixels';
import { render, shift, type Kind, type Sound } from './synth';

// An old machine that sings the song. Each one has its own noises around the
// data, plays the song's tune beneath it in its own voice, and has a picture
// that moves with all of it. The data itself is the same whichever sings.

// Every picture is this many pixels, standing on the same floor.
export const WIDTH = 80;
export const HEIGHT = 72;

export interface Part {
  sounds: Sound[];
  seconds: number;
}

// What a picture is drawn from.
export interface Scene {
  on: boolean; // this is the machine that's picked
  clock: number; // seconds since the page opened, for anything that blinks
  t: number; // seconds into what is playing; below zero when nothing is
  sounds: Sound[]; // what is playing
  beats: Beat[]; // the data's tones, on the same clock
}

export interface Machine {
  id: string;
  name: string;
  mouth: [number, number]; // where its sound comes out, in the picture's pixels: the rings leave from here
  intro(bytes: Uint8Array): Part; // once, before the first time through
  lead(): Part; // before the data, every time through
  under(notes: { t: number; degree: number }[], seconds: number): Sound[]; // the song's tune, beneath the data, all of it under 1.8 kHz
  caught: Part; // when a phone has the coins
  draw(px: Pixels, scene: Scene): void;
}

// The sound of one of these kinds that is sounding now, if any.
export const sounding = (s: Scene, ...kinds: Kind[]) => s.sounds.find((x) => kinds.includes(x.kind) && s.t >= x.t && s.t < x.t + x.d);

// How long ago the last sound of this kind started; Infinity if none has.
export function since(s: Scene, kind: Kind): number {
  let last = Infinity;
  for (const x of s.sounds) if (x.kind === kind && x.t <= s.t) last = Math.min(last, s.t - x.t);
  return last;
}

// The six tones of the data beat sounding now, each 0 to 15 within its band; null when no data is.
export function nibbles(s: Scene): number[] | null {
  for (let i = s.beats.length - 1; i >= 0; i--) {
    const beat = s.beats[i]!;
    if (beat.t > s.t) continue;
    const end = s.beats[i + 1]?.t ?? beat.t + 0.13;
    return s.t < end && beat.tones.length === 6 ? beat.tones.map((tone) => tone % 16) : null;
  }
  return null;
}

// One time through the song, as this machine sings it.
export interface Play {
  samples: Float32Array<ArrayBuffer>;
  sounds: Sound[]; // the machine's own noises in it
  dataAt: number; // seconds in, where the data starts
}

// `data` is the song from ggwave. The first time through opens with the machine's intro.
export function compose(machine: Machine, bytes: Uint8Array, data: Float32Array, rate: number, first: boolean): Play {
  const sounds: Sound[] = [];
  let at = 0;
  for (const part of first ? [machine.intro(bytes), machine.lead()] : [machine.lead()]) {
    sounds.push(...shift(part.sounds, at));
    at += part.seconds;
  }
  const start = Math.round(at * rate);
  const dataAt = start / rate;
  const seconds = data.length / rate;
  sounds.push(...shift(machine.under(tuneNotes(bytes, seconds), seconds), dataAt));
  const samples = render(sounds, rate, dataAt + seconds);
  for (let i = 0; i < data.length && start + i < samples.length; i++) samples[start + i]! += data[i]!;
  return { samples, sounds, dataAt };
}

// The pitched noises before the data, for the stave to draw ahead of the data's own tones.
export const pitches = (play: Play) => play.sounds.filter((s) => s.t < play.dataAt).flatMap((s) => (s.hz ?? []).map((hz) => ({ t: s.t, hz })));

// Colours the pictures share: the floor's shadow on the green page, and the putty plastic of the time.
export const SHADOW = 'rgb(32 32 32 / 0.2)';
export const BEIGE = { line: '#2a2520', hi: '#f6efd9', top: '#e9dfc6', face: '#d5c8a8', low: '#b9a983', deep: '#8a7b5c' };
export const LAMP = { red: '#ff5a3c', redHi: '#ffd0b8', redOff: '#5a1d15', green: '#6dff7a', greenOff: '#1f5a2a' };
