import type { Beat } from '../score';
import { MACHINES } from './index';
import { HEIGHT, WIDTH, type Machine } from './machine';
import { Pixels } from './pixels';
import type { Sound } from './synth';

// The machines on the page. Three stand in a row, each a button: tap one and it
// sings. While it sings it is drawn again, alone and large, and that picture
// moves with what it plays, on the audio clock, so a light or a key changes on
// the very sound it belongs to. In the row a machine wakes under the pointer.

const FRAME_MS = 40; // pixel art redrawn 25 times a second is plenty

export class Cast {
  private row: { machine: Machine; px: Pixels }[];
  private large: Pixels;
  private singer: Machine | null = null; // the one drawn large
  private near: Machine | null = null; // the one under the pointer, or with the keyboard's focus
  private playing: { at: number; until: number; sounds: Sound[]; beats: Beat[] } | null = null;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private drawn = 0;

  // `host` takes the row; `large` is the canvas for the one that sings; `clock` is the audio clock, in seconds.
  constructor(
    host: HTMLElement,
    large: HTMLCanvasElement,
    private clock: () => number,
    onTap: (machine: Machine) => void,
  ) {
    this.large = new Pixels(large, WIDTH, HEIGHT);
    this.row = MACHINES.map((machine) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'machine';
      button.innerHTML = `<canvas aria-hidden="true"></canvas><span class="machine-name">${machine.name}</span>`;
      host.append(button);
      button.addEventListener('click', () => onTap(machine));
      const wake = (on: boolean) => () => {
        this.near = on ? machine : this.near === machine ? null : this.near;
        if (this.still) this.paint();
      };
      button.addEventListener('pointerenter', wake(true));
      button.addEventListener('pointerleave', wake(false));
      button.addEventListener('focus', wake(true));
      button.addEventListener('blur', wake(false));
      return { machine, px: new Pixels(button.querySelector('canvas')!, WIDTH, HEIGHT) };
    });
    this.paint();
    if (!this.still) requestAnimationFrame(this.tick);
  }

  // A machine's picture in the row.
  pictureOf(machine: Machine): HTMLCanvasElement {
    return this.row.find((r) => r.machine === machine)!.px.canvas;
  }

  // Draws this machine large, switched on; null when none is singing.
  show(machine: Machine | null) {
    this.singer = machine;
    if (!machine) this.playing = null;
    this.paint();
  }

  // The machine that's shown starts playing these sounds at clock time `at`. `beats` are the data's tones, on the sounds' clock.
  play(at: number, seconds: number, sounds: Sound[], beats: Beat[]) {
    this.playing = { at, until: at + seconds, sounds, beats };
  }

  rest() {
    this.playing = null;
  }

  private tick = (now: number) => {
    requestAnimationFrame(this.tick);
    if (now - this.drawn < FRAME_MS) return;
    this.drawn = now;
    this.paint();
  };

  private paint() {
    const clock = this.still ? 0 : performance.now() / 1000;
    if (this.singer) {
      const now = this.playing ? this.clock() : 0; // the clock isn't asked for until something plays: the page may still be setting it up
      if (this.playing && now >= this.playing.until) this.playing = null;
      const play = this.still ? null : this.playing;
      this.large.clear();
      this.singer.draw(this.large, { on: true, clock, t: play ? now - play.at : -1, sounds: play?.sounds ?? [], beats: play?.beats ?? [] });
      return; // the row is out of sight
    }
    for (const { machine, px } of this.row) {
      px.clear();
      machine.draw(px, { on: machine === this.near, clock, t: -1, sounds: [], beats: [] });
    }
  }
}
