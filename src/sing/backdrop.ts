// Behind the title: when a phone catches the coins, one big thick ring goes
// out from the middle of the screen, in cream. No gradients. With reduced
// motion there is none.

const CREAM = '245 255 240';
const RING_S = 3;

export class Backdrop {
  private born: number[] = []; // when each ring started, in seconds

  constructor(private canvas: HTMLCanvasElement) {}

  caught() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const drawing = this.born.length > 0;
    this.born.push(performance.now() / 1000);
    if (!drawing) requestAnimationFrame(this.tick);
  }

  private tick = () => {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const scale = devicePixelRatio || 1;
    if (this.canvas.width !== Math.round(w * scale) || this.canvas.height !== Math.round(h * scale)) {
      this.canvas.width = Math.round(w * scale);
      this.canvas.height = Math.round(h * scale);
    }
    const g = this.canvas.getContext('2d')!;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, w, h);
    const now = performance.now() / 1000;
    this.born = this.born.filter((born) => now - born < RING_S);
    for (const born of this.born) {
      const age = (now - born) / RING_S;
      g.strokeStyle = `rgb(${CREAM} / ${1 - age})`;
      g.lineWidth = 22;
      g.beginPath();
      g.arc(w / 2, h * 0.45, (1 - (1 - age) ** 3) * Math.max(w, h) * 0.8, 0, Math.PI * 2);
      g.stroke();
    }
    if (this.born.length) requestAnimationFrame(this.tick); // it stops drawing when the last ring is gone
  };
}
