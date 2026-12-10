// A small canvas painted one fat pixel at a time, for the machines' pictures.
// The canvas is as many pixels as the picture; the stylesheet shows it larger
// and keeps the pixels square and sharp.

// Letters three pixels wide and five tall: each digit is a row, its bits the pixels.
const FONT: Record<string, string> = {
  A: '25755', D: '65556', E: '74647', G: '34553', H: '55755', I: '72227', L: '44447', N: '75555', O: '75557', P: '75744',
  R: '65655', S: '34216', T: '72222', U: '55557', Y: '55222',
  0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34652', 7: '71222', 8: '75757', 9: '25316',
  ']': '62226', '.': '00002',
};

export class Pixels {
  private g: CanvasRenderingContext2D;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly w: number,
    readonly h: number,
  ) {
    canvas.width = w;
    canvas.height = h;
    this.g = canvas.getContext('2d')!;
  }

  clear() {
    this.g.clearRect(0, 0, this.w, this.h);
  }

  // A filled rectangle.
  r(x: number, y: number, w: number, h: number, color: string) {
    this.g.fillStyle = color;
    this.g.fillRect(Math.round(x), Math.round(y), w, h);
  }

  p(x: number, y: number, color: string) {
    this.r(x, y, 1, 1, color);
  }

  // A rectangle with a one-pixel line round it and its corners cut, filled or not.
  box(x: number, y: number, w: number, h: number, line: string, fill?: string) {
    if (fill) this.r(x + 1, y + 1, w - 2, h - 2, fill);
    this.r(x + 1, y, w - 2, 1, line);
    this.r(x + 1, y + h - 1, w - 2, 1, line);
    this.r(x, y + 1, 1, h - 2, line);
    this.r(x + w - 1, y + 1, 1, h - 2, line);
  }

  // Every other pixel of a rectangle: a shade between two colours.
  dither(x: number, y: number, w: number, h: number, color: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((x + i + y + j) % 2 === 0) this.p(x + i, y + j, color);
  }

  // A line through the points, one pixel wide. With two colours they alternate, like a braided cord.
  path(points: [number, number][], color: string, other = color) {
    let n = 0;
    for (let i = 0; i + 1 < points.length; i++) {
      let [x, y] = points[i]!;
      const [x1, y1] = points[i + 1]!;
      const dx = Math.abs(x1 - x);
      const dy = -Math.abs(y1 - y);
      const sx = x < x1 ? 1 : -1;
      const sy = y < y1 ? 1 : -1;
      let e = dx + dy;
      for (;;) {
        this.p(x, y, n++ % 2 ? other : color);
        if (x === x1 && y === y1) break;
        const e2 = 2 * e;
        if (e2 >= dy) {
          e += dy;
          x += sx;
        }
        if (e2 <= dx) {
          e += dx;
          y += sy;
        }
      }
    }
  }

  disc(cx: number, cy: number, radius: number, color: string) {
    for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) if (x * x + y * y <= radius * radius + radius * 0.6) this.p(cx + x, cy + y, color);
  }

  // Capitals and digits, four pixels apart.
  text(x: number, y: number, words: string, color: string) {
    [...words].forEach((ch, i) => {
      const rows = FONT[ch];
      if (!rows) return; // a space
      [...rows].forEach((row, j) => {
        for (let bit = 0; bit < 3; bit++) if (Number(row) & (4 >> bit)) this.p(x + i * 4 + bit, y + j, color);
      });
    });
  }
}
