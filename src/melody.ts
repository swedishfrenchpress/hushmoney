// The tune of a song. ggwave's tones carry the payment and sound like a modem;
// the tune is a melody in E major pentatonic (E F# G# B C#) that the machine
// singing the song plays beneath them, in its own voice. It is made from the
// song's own bytes, so every payment has its own tune, and it always lands home
// on E. The phone can make the same tune from the song it caught.

const SCALE = [0, 2, 4, 7, 9]; // semitones above E: E F# G# B C#
const LOW_MIDI = 64; // E4
const SPAN = 11; // pentatonic degrees from E4 up to E6 (1.32 kHz)
const NOTE_S = 0.2; // a new note this often

const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12);
export const NOTE_NAMES = ['E', 'F♯', 'G♯', 'B', 'C♯'];
export const degreeHz = (d: number) => midiHz(LOW_MIDI + 12 * Math.floor(d / 5) + SCALE[d % 5]!);

// The degrees of the tune: a walk that each byte nudges a step or two up or
// down, ending on E5.
export function tune(bytes: Uint8Array, count: number): number[] {
  const home = 5; // E5
  let d = 8; // opens near B5
  const out: number[] = [];
  for (let i = 0; i < count - 1; i++) {
    const b = bytes[i % bytes.length] ?? 0;
    d += [-2, -1, -1, 0, 1, 1, 2, -3][b & 7]!;
    // pulled gently back toward the middle so it never wanders off
    if (d > 9) d -= 2;
    if (d < 2) d += 2;
    out.push(Math.max(0, Math.min(SPAN, d)));
  }
  out.push(home);
  return out;
}

const countFor = (seconds: number) => Math.max(2, Math.floor((seconds - 0.3) / NOTE_S));

// The tune a song has when it is sung in the usual (fast) mode, about 1.83 s of sound:
// the one the laptop plays and the phone can show again.
export const songTune = (bytes: Uint8Array): number[] => tune(bytes, countFor(1.83));

// The tune's notes for a song of `seconds`: when each starts and its pentatonic degree (0 to 11).
export function tuneNotes(bytes: Uint8Array, seconds: number): { t: number; degree: number }[] {
  return tune(bytes, countFor(seconds)).map((degree, n) => ({ t: n * NOTE_S, degree }));
}
