// The pixel-art gold coin shared by the phone (/listen), the laptop's caught screen (/),
// and Chapter 4 of How it works (/how). One coin everywhere, no WebGL required.

const PAL = {
  LINE: '#181818',
  GOLD: '#ffd147',
  GOLD_HI: '#fff1a8',
  GOLD_LO: '#e6a817',
  GOLD_EDGE: '#c88c10',
  GLINT: '#ffffff',
} as const;

const GLINT_PERIOD_MS = 3800;
const GLINT_SWEEP_MS = 640;

// Returns a normalized sweep position in [0, 1] during the brief periodic shine, or -1 at rest.
export function coinGlint(nowMs: number): number {
  const phase = ((nowMs % GLINT_PERIOD_MS) + GLINT_PERIOD_MS) % GLINT_PERIOD_MS;
  if (phase > GLINT_SWEEP_MS) return -1;
  const u = phase / GLINT_SWEEP_MS;
  // Ease-in-out cubic so the gleam glides smoothly across the gold face.
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export function drawPixelCoinDisc(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radiusPx: number,
  cell: number,
  opts: { scaleX?: number; sheen?: number; glint?: number } = {},
) {
  const scaleX = Math.max(0.08, Math.min(1, opts.scaleX ?? 1));
  const sheenShift = opts.sheen ?? -0.45;
  const glint = opts.glint ?? -1;
  const rCells = Math.max(6, Math.round(radiusPx / cell));
  const rx = Math.max(1, rCells * scaleX);
  const edgeW = scaleX < 0.96 ? Math.max(1, Math.round((1 - scaleX) * 3.5)) : 0;

  // Glint diagonal center in normalized (nx + ny) space: sweeps from -1.8 (top-left) to +1.8 (bottom-right).
  const glintPos = glint >= 0 ? -1.8 + glint * 3.6 : 99;

  // When turning, show the coin's pixel thickness edge behind the face.
  if (edgeW > 0) {
    for (let gy = -rCells; gy <= rCells; gy++) {
      const yFrac = gy / rCells;
      if (Math.abs(yFrac) > 1) continue;
      const halfX = Math.round(Math.sqrt(Math.max(0, 1 - yFrac * yFrac)) * rx);
      for (let ex = 1; ex <= edgeW; ex++) {
        const gx = halfX + ex;
        const isOutline = ex === edgeW || Math.abs(gy) >= rCells - 1;
        g.fillStyle = isOutline ? PAL.LINE : gy < 0 ? PAL.GOLD_LO : PAL.GOLD_EDGE;
        g.fillRect(Math.round(cx + gx * cell - cell / 2), Math.round(cy + gy * cell - cell / 2), Math.ceil(cell), Math.ceil(cell));
      }
    }
  }

  for (let gy = -rCells; gy <= rCells; gy++) {
    for (let gx = -Math.ceil(rx) - 1; gx <= Math.ceil(rx) + 1; gx++) {
      const nx = gx / rx;
      const ny = gy / rCells;
      const d = Math.hypot(nx, ny);
      if (d > 1 + 0.25 / rCells) continue;
      const borderIn = 1 - 0.85 / rCells;
      const rimIn = 1 - 1.85 / rCells;
      let col: string = PAL.GOLD;
      if (d >= borderIn) col = PAL.LINE;
      else if (d >= rimIn) col = nx + ny < 0 ? PAL.GOLD_HI : PAL.GOLD_LO;
      else {
        const diag = nx + ny;
        const distGlint = Math.abs(diag - glintPos);
        if (glint >= 0 && distGlint < 0.16) col = PAL.GLINT;
        else if (glint >= 0 && distGlint < 0.34) col = PAL.GOLD_HI;
        else if (diag < sheenShift) col = PAL.GOLD_HI;
      }
      g.fillStyle = col;
      g.fillRect(Math.round(cx + gx * cell - cell / 2), Math.round(cy + gy * cell - cell / 2), Math.ceil(cell), Math.ceil(cell));
    }
  }
}

export interface PixelCoin {
  turn(): void;
  destroy(): void;
}

// Mounts a crisp pixel-art gold coin inside `host` (e.g. #sing .coin or #how .coin).
// Plays a horizontal coin-flip turn on `turn()`, then sweeps a brief periodic shine every ~3.8s.
// Sleeps between glints (0 idle rAF) and pauses when hidden or under reduced motion.
export function makePixelCoin(host: HTMLElement): PixelCoin {
  const canvas = document.createElement('canvas');
  canvas.className = 'pixel-coin';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  host.classList.add('pixel-coin-on');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0;
  let timer = 0;
  let dead = false;
  let turning = false;
  let turnStart = 0;
  let glintStart = -1;
  const TURN_MS = 680;

  const paint = (scaleX: number, sheen: number, glint = -1) => {
    const rect = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const g = canvas.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.imageSmoothingEnabled = false;

    const radius = Math.min(w, h) * 0.485;
    const cell = Math.max(3, Math.round(radius / 18));
    drawPixelCoinDisc(g, w / 2, h / 2, radius, cell, { scaleX, sheen, glint });
  };

  const scheduleGlint = (delay = GLINT_PERIOD_MS - GLINT_SWEEP_MS) => {
    clearTimeout(timer);
    if (dead || document.hidden || reduced.matches) return;
    timer = window.setTimeout(() => {
      if (dead || document.hidden || reduced.matches) return;
      glintStart = performance.now();
      if (!raf) raf = requestAnimationFrame(step);
    }, delay);
  };

  const step = (now: number) => {
    raf = 0;
    if (dead) return;
    if (reduced.matches || document.hidden) {
      turning = false;
      glintStart = -1;
      paint(1, -0.45, -1);
      return;
    }
    if (turning) {
      const p = Math.min(1, (now - turnStart) / TURN_MS);
      const e = 1 - Math.pow(1 - p, 3);
      const scaleX = Math.max(0.12, Math.abs(Math.cos((1 - e) * Math.PI)));
      const sheen = -1.6 + e * 1.15;
      paint(scaleX, sheen, -1);
      if (p < 1) {
        raf = requestAnimationFrame(step);
      } else {
        turning = false;
        paint(1, -0.45, -1);
        scheduleGlint(1600);
      }
      return;
    }
    if (glintStart >= 0) {
      const u = Math.min(1, (now - glintStart) / GLINT_SWEEP_MS);
      const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      paint(1, -0.45, ease);
      if (u < 1) {
        raf = requestAnimationFrame(step);
      } else {
        glintStart = -1;
        paint(1, -0.45, -1);
        scheduleGlint();
      }
      return;
    }
    paint(1, -0.45, -1);
  };

  const onVis = () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
      clearTimeout(timer);
      glintStart = -1;
    } else if (!reduced.matches) {
      scheduleGlint(1800);
    }
  };
  const onReduced = () => {
    if (reduced.matches) {
      cancelAnimationFrame(raf);
      raf = 0;
      clearTimeout(timer);
      turning = false;
      glintStart = -1;
      paint(1, -0.45, -1);
    } else {
      scheduleGlint(1800);
    }
  };

  const ro = new ResizeObserver(() => {
    if (!turning && glintStart < 0) paint(1, -0.45, -1);
  });
  ro.observe(host);
  document.addEventListener('visibilitychange', onVis);
  reduced.addEventListener('change', onReduced);
  paint(1, -0.45, -1);
  scheduleGlint(2200);

  return {
    turn() {
      if (dead) return;
      clearTimeout(timer);
      glintStart = -1;
      if (reduced.matches) {
        paint(1, -0.45, -1);
        return;
      }
      turning = true;
      turnStart = performance.now();
      if (!raf) raf = requestAnimationFrame(step);
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      reduced.removeEventListener('change', onReduced);
      canvas.remove();
      host.classList.remove('pixel-coin-on');
    },
  };
}
