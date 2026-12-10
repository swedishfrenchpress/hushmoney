// The title's letters can move one at a time: three lift in turn when its bells
// are rung, each higher than the last, and the whole word dips once when a phone
// catches the coins. With reduced motion nothing moves.

const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class TitleBells {
  private timers: number[] = [];

  constructor(private letters: HTMLElement[]) {}

  private lift(letter: number, degree: number) {
    const em = 0.05 + (0.11 * degree) / 11;
    this.letters[letter]?.animate(
      [{ transform: 'translateY(0)' }, { transform: `translateY(${-em}em)`, offset: 0.2 }, { transform: 'translateY(0)' }],
      { duration: 950, easing: EASE },
    );
  }

  // The title's own bells, rung by a click on it or by the sound check: E, G♯, B, three letters
  // in turn, starting `late` seconds from now, when the first bell reaches the speakers.
  chime(late: number) {
    if (still()) return;
    [
      [1, 0],
      [4, 2],
      [7, 3],
    ].forEach(([letter, degree], i) => this.timers.push(window.setTimeout(() => this.lift(letter!, degree!), late * 1000 + i * 160)));
  }

  // The coins are caught: the whole word dips once and is still.
  settle() {
    this.rest();
    if (still()) return;
    for (const l of this.letters) l.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(0.04em)', offset: 0.3 }, { transform: 'translateY(0)' }], { duration: 900, easing: EASE });
  }

  rest() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }
}
