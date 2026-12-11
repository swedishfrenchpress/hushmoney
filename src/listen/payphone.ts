import { coinGlint, drawPixelCoinDisc } from '../coin';
import type { Look, Sound } from './orb';

// The phone listener's pixel-art payphone: the receiving end of the laptop's payphone.
// Drag the handset off its hook (or tap) and it pulls right up to the glass with its
// perforated earpiece facing you, connected by a spring-weighted armored steel cord.

const PAL = {
  LINE: '#14161a',
  BODY: '#343a43',
  BODY_HI: '#525a66',
  BODY_LO: '#22262c',
  BLUE: '#2c6fdb',
  BLUE_DIM: '#234f96',
  BLUE_HI: '#6ea2f5',
  STEEL: '#c5ccd3',
  STEEL_HI: '#f0f4f7',
  STEEL_LO: '#8d97a1',
  STEEL_DEEP: '#5d6770',
  LCD_ON: '#a9b78b',
  LCD_OFF: '#7f8a6a',
  LCD_INK: '#2f3a22',
  GOLD: '#ffd24a',
  GOLD_HI: '#fff3b0',
  GOLD_LO: '#b8860b',
  GREEN: '#7bfb70',
  HANDSET: '#2a2e35',
  HANDSET_HI: '#59616d',
  SHADOW: 'rgba(18, 22, 26, 0.24)',
};

const FONT: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '001', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  A: ['010', '101', '111', '101', '101'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  G: ['111', '100', '101', '101', '111'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['111', '101', '101', '101', '101'],
  O: ['111', '101', '101', '101', '111'],
  P: ['111', '101', '111', '100', '100'],
  S: ['111', '100', '111', '001', '111'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  ' ': ['000', '000', '000', '000', '000'],
};

interface Spring {
  v: number;
  s: number;
}
const pull = (sp: Spring, to: number, stiff: number, damp: number, dt: number) => {
  sp.s += ((to - sp.v) * stiff - sp.s * damp) * dt;
  sp.v += sp.s * dt;
};

function pxText(g: CanvasRenderingContext2D, x: number, y: number, text: string, s: number, color: string) {
  g.fillStyle = color;
  let cx = x;
  for (const ch of text.toUpperCase()) {
    const glyph = FONT[ch];
    if (glyph) {
      for (let r = 0; r < glyph.length; r++) {
        for (let c = 0; c < glyph[r]!.length; c++) {
          if (glyph[r]![c] === '1') g.fillRect(Math.round((cx + c) * s), Math.round((y + r) * s), Math.ceil(s), Math.ceil(s));
        }
      }
    }
    cx += 4;
  }
}

function drawPayphoneBody(
  g: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  s: number,
  opts: {
    on: boolean;
    hookUp: boolean;
    bars: number[];
    lcdText: string;
    coinFlash: boolean;
    coinInTray: boolean;
    activeKey: number;
  },
) {
  const r = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(Math.round(ox + x * s), Math.round(oy + y * s), Math.ceil(w * s), Math.ceil(h * s));
  };

  r(-4, 63, 48, 1, PAL.SHADOW);
  r(0, 64, 40, 1, PAL.SHADOW);

  const hookY = opts.hookUp ? 18 : 20;
  r(-5, hookY, 6, 2, PAL.STEEL);
  r(-5, hookY + 2, 6, 1, PAL.STEEL_LO);

  r(0, 0, 40, 63, PAL.LINE);
  r(1, 1, 38, 61, PAL.BODY);
  r(1, 1, 38, 1, PAL.BODY_HI);
  r(1, 1, 1, 61, PAL.BODY_HI);
  r(37, 2, 2, 60, PAL.BODY_LO);

  r(2, 3, 36, 9, opts.on ? PAL.BLUE : PAL.BLUE_DIM);
  r(2, 3, 36, 1, opts.on ? PAL.BLUE_HI : PAL.BLUE);
  pxText(g, ox / s + 11, oy / s + 5, 'PHONE', s, opts.on ? '#ffffff' : '#a9bfe6');

  r(3, 14, 34, 29, PAL.STEEL);
  r(3, 14, 34, 1, PAL.STEEL_HI);
  r(3, 14, 1, 29, PAL.STEEL_HI);
  r(36, 15, 1, 28, PAL.STEEL_LO);
  r(4, 42, 33, 1, PAL.STEEL_LO);

  r(5, 16, 21, 7, PAL.LINE);
  r(6, 17, 19, 5, opts.on ? PAL.LCD_ON : PAL.LCD_OFF);
  if (opts.bars.some((b) => b > 0)) {
    opts.bars.forEach((n, i) => {
      const h = 1 + Math.floor(n / 4);
      r(7 + i * 3, 21 - h + 1, 2, h, PAL.LCD_INK);
    });
  } else {
    pxText(g, ox / s + 8, oy / s + 17, opts.lcdText, s, PAL.LCD_INK);
  }

  r(29, 16, 6, 8, PAL.STEEL_LO);
  r(29, 16, 6, 1, PAL.STEEL_HI);
  r(30, 17, 4, 6, PAL.BODY_LO);
  r(32, 18, 1, 4, opts.coinFlash ? PAL.GOLD : PAL.LINE);

  for (let k = 0; k < 12; k++) {
    const kx = 6 + (k % 3) * 7;
    const ky = 26 + Math.floor(k / 3) * 4;
    if (k === opts.activeKey) {
      r(kx, ky, 5, 1, PAL.STEEL_LO);
      r(kx, ky + 1, 5, 2, PAL.GOLD);
    } else {
      r(kx, ky, 5, 2, '#f1f3f5');
      r(kx, ky + 2, 5, 1, '#a4adb6');
    }
  }

  r(29, 27, 6, 6, PAL.STEEL_DEEP);
  r(30, 28, 4, 4, PAL.STEEL_HI);
  r(28, 35, 8, 6, '#f4c430');
  r(29, 36, 6, 1, '#8a6d10');
  r(29, 38, 4, 1, '#8a6d10');

  r(3, 44, 34, 17, PAL.STEEL_LO);
  r(3, 44, 34, 1, PAL.STEEL);
  r(36, 45, 1, 16, PAL.STEEL_DEEP);
  r(6, 48, 12, 10, PAL.LINE);
  r(7, 49, 10, 8, PAL.BODY_LO);
  r(7, 49, 10, 3, PAL.STEEL_DEEP);
  r(7, 49, 10, 1, PAL.STEEL);
  if (opts.coinInTray) {
    r(10, 52, 4, 4, PAL.GOLD);
    r(10, 52, 2, 1, PAL.GOLD_HI);
    r(13, 55, 1, 1, PAL.GOLD_LO);
  }
  r(26, 51, 5, 5, PAL.STEEL_DEEP);
  r(28, 53, 1, 1, PAL.LINE);
}

function drawPixelHandset(
  g: CanvasRenderingContext2D,
  s: number,
  faceForward: number,
  opts: { active: boolean; heard: boolean; pulse: number },
) {
  const r = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(Math.round(x * s), Math.round(y * s), Math.ceil(w * s), Math.ceil(h * s));
  };

  const cupW = Math.round(11 + faceForward * 5);
  const cupH = Math.round(9 + faceForward * 4);
  const handleW = Math.round(7 + faceForward * 1);
  const hx = -Math.floor(cupW / 2);

  const sx = -Math.floor(handleW / 2);
  const topY = -17;
  const botY = 17 - cupH;

  if (faceForward > 0.05) {
    const shOff = Math.round(faceForward * 2);
    const shCol = `rgba(18, 22, 26, ${(0.14 * faceForward).toFixed(2)})`;
    r(hx + shOff, topY + shOff, cupW, cupH, shCol);
    r(sx + shOff, topY + cupH + shOff, handleW, botY - (topY + cupH), shCol);
    r(hx + shOff, botY + shOff, cupW, cupH, shCol);
  }

  r(sx, -9, handleW, 18, PAL.LINE);
  r(sx + 1, -9, handleW - 2, 18, PAL.HANDSET);
  r(sx + 1, -9, 1, 18, PAL.HANDSET_HI);

  for (const [idx, cy] of [topY, botY].entries()) {
    r(hx, cy, cupW, cupH, PAL.LINE);
    r(hx + 1, cy + 1, cupW - 2, cupH - 2, PAL.HANDSET);
    r(hx + 1, cy + 1, 1, cupH - 2, PAL.HANDSET_HI);
    r(hx + 1, cy + 1, cupW - 2, 1, PAL.HANDSET_HI);

    if (faceForward > 0.35) {
      const gx = hx + 3;
      const gw = cupW - 6;
      const gy = cy + 3;
      const gh = cupH - 6;
      r(gx - 1, gy - 1, gw + 2, gh + 2, PAL.BODY_LO);
      const holeColor = idx === 0 && opts.heard ? PAL.GOLD : idx === 0 && opts.active ? PAL.GREEN : PAL.LINE;
      for (let py = 0; py < gh; py += 2) {
        for (let px = 0; px < gw; px += 2) {
          r(gx + px, gy + py, 1, 1, holeColor);
        }
      }
      if (idx === 0 && opts.active && opts.pulse > 0.15) {
        g.fillStyle = opts.heard
          ? `rgba(255, 210, 74, ${(Math.min(1, opts.pulse) * 0.45).toFixed(2)})`
          : `rgba(123, 251, 112, ${(Math.min(1, opts.pulse) * 0.35).toFixed(2)})`;
        g.fillRect(Math.round((gx - 1) * s), Math.round((gy - 1) * s), Math.ceil((gw + 2) * s), Math.ceil((gh + 2) * s));
      }
    } else {
      r(hx + 4, cy + 4, 1, 1, PAL.LINE);
      r(hx + 6, cy + 4, 1, 1, PAL.LINE);
    }
  }
}

function drawPixelCord(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, cell: number, slack: number) {
  const steps = 26;
  const mx = (x0 + x1) * 0.5;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const sag = Math.max(10, slack - dist * 0.14);
  const my = Math.max(y0, y1) + sag;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const it = 1 - t;
    const bx = it * it * x0 + 2 * it * t * mx + t * t * x1;
    const by = it * it * y0 + 2 * it * t * my + t * t * y1;
    const coil = Math.sin(t * Math.PI * 14) * (cell * 0.52);
    const px = Math.round((bx + coil) / cell) * cell;
    const py = Math.round(by / cell) * cell;
    g.fillStyle = PAL.LINE;
    g.fillRect(px - cell * 0.5, py - cell * 0.5, cell * 2, cell * 2);
    g.fillStyle = i % 2 === 0 ? PAL.STEEL : PAL.STEEL_DEEP;
    g.fillRect(px, py, cell, cell);
  }
}

export interface PayphoneListener {
  look(next: Look): void;
  destroy(): void;
}

export function makePayphone(
  host: HTMLElement,
  sound: () => Sound,
  actions: { onPickUp: () => void; onHangUp: () => void },
): PayphoneListener {
  const canvas = document.createElement('canvas');
  canvas.className = 'payphone';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  host.classList.add('payphone-on');

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let currentLook: Look = 'idle';
  const hxSp: Spring = { v: 0, s: 0 };
  const hySp: Spring = { v: 0, s: 0 };
  const liftSp: Spring = { v: 0, s: 0 };
  const coinSp: Spring = { v: 0, s: 0 };
  const bars = [0, 0, 0, 0, 0, 0];

  let initialized = false;
  let dragging = false;
  let pointerId: number | null = null;
  let downX = 0;
  let downY = 0;
  let downT = 0;
  let dragX = 0;
  let dragY = 0;
  let suppressClick = false;
  let restPos = { x: 0, y: 0 };
  let listenPos = { x: 0, y: 0 };
  let lastNow = performance.now();
  let raf = 0;

  const isActive = (l: Look) => l === 'listening' || l === 'heard' || l === 'catching';
  const isCaught = (l: Look) => l === 'caught' || l === 'landed';

  const onDown = (e: PointerEvent) => {
    if (dragging || currentLook === 'catching' || currentLook === 'sending' || isCaught(currentLook)) return;
    const hRect = host.getBoundingClientRect();
    if (!hRect.width) return;
    const sx = hRect.left + hRect.width * 0.5;
    const sy = hRect.top + hRect.height * 0.5;
    dragging = true;
    pointerId = e.pointerId;
    downX = dragX = e.clientX - sx;
    downY = dragY = e.clientY - sy;
    downT = e.timeStamp;
    host.setPointerCapture(e.pointerId);
  };

  const onMove = (e: PointerEvent) => {
    if (!dragging || e.pointerId !== pointerId) return;
    const hRect = host.getBoundingClientRect();
    dragX = e.clientX - (hRect.left + hRect.width * 0.5);
    dragY = e.clientY - (hRect.top + hRect.height * 0.5);
    if (Math.hypot(dragX - downX, dragY - downY) >= 10) host.classList.add('grabbing');
    if (still.matches) draw(performance.now());
  };

  const onUp = (e: PointerEvent) => {
    if (!dragging || e.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    if (host.hasPointerCapture(e.pointerId)) host.releasePointerCapture(e.pointerId);
    host.classList.remove('grabbing');
    const distMoved = Math.hypot(dragX - downX, dragY - downY);
    if (distMoved < 14) return; // let the native click handler toggle tap-to-listen

    suppressClick = true;
    window.setTimeout(() => (suppressClick = false), 80);

    const elapsed = Math.max(16, e.timeStamp - downT);
    const vel = distMoved / elapsed;
    const offHookDist = Math.hypot(hxSp.v - restPos.x, hySp.v - restPos.y);
    const flickUp = downY - dragY > 24 && vel > 0.14;
    const flickDown = dragY - downY > 24 && vel > 0.14;

    if (currentLook === 'idle' || currentLook === 'gone' || currentLook === 'timeout' || currentLook === 'denied') {
      if (offHookDist > 38 || flickUp) actions.onPickUp();
    } else if (currentLook === 'listening' || currentLook === 'heard') {
      if (offHookDist < 54 || flickDown) actions.onHangUp();
    }
    if (still.matches) draw(performance.now());
  };

  // Capture-phase click guard so a finished drag doesn't also fire the tap toggle.
  const onClickCapture = (e: MouseEvent) => {
    if (!suppressClick) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    suppressClick = false;
  };

  host.addEventListener('pointerdown', onDown);
  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerup', onUp);
  host.addEventListener('pointercancel', onUp);
  host.addEventListener('click', onClickCapture, true);

  const draw = (now: number) => {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;

    const rect = canvas.getBoundingClientRect();
    if (rect.width && rect.height) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.round(rect.width * dpr);
      const ch = Math.round(rect.height * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const W = rect.width;
      const H = rect.height;
      const hRect = host.getBoundingClientRect();
      const stageX = hRect.left + hRect.width * 0.5 - rect.left;
      const stageY = hRect.top + hRect.height * 0.5 - rect.top;
      const stageW = Math.min(W, 440);
      const stageH = Math.max(420, Math.min(560, H * 0.64));
      const baseScale = Math.max(3, Math.floor(Math.min(stageW * 0.56, stageH * 0.42) / 64));
      const macroScale = Math.min(11.5, Math.min(stageW * 0.48, innerWidth * 0.48) / 16, (stageH * 0.62) / 34);
      const restBodyW = 40 * baseScale;
      const restBodyH = 63 * baseScale;
      const restBodyX = stageW * 0.06 - restBodyW * 0.5;
      const restBodyY = -restBodyH * 0.5;
      restPos = { x: restBodyX - 8 * baseScale, y: restBodyY + 29 * baseScale };
      listenPos = { x: 0, y: -stageH * 0.1 };

      if (!initialized) {
        hxSp.v = restPos.x;
        hySp.v = restPos.y;
        initialized = true;
      }

      const active = isActive(currentLook);
      const caught = isCaught(currentLook);
      const heard = currentLook === 'heard' || currentLook === 'catching';
      const snd = sound();
      const t = now / 1000;

      if (active) {
        const amp = Math.min(1, snd.level * 2.2 + (heard ? 0.55 : 0.12));
        for (let i = 0; i < 6; i++) {
          const wave = 0.5 + 0.5 * Math.sin(t * (heard ? 14 : 6.5) + i * 1.4);
          bars[i] = Math.max(1, Math.min(15, Math.round(amp * (6 + wave * 9))));
        }
      } else {
        for (let i = 0; i < 6; i++) bars[i] = 0;
      }

      let targetX = active ? listenPos.x : restPos.x;
      let targetY = active ? listenPos.y : restPos.y;
      if (dragging) {
        const anchorX = restBodyX;
        const anchorY = restBodyY + 56 * baseScale;
        const dx = dragX - anchorX;
        const dy = dragY - anchorY;
        const maxReach = Math.min(260, stageW * 0.68);
        const d = Math.hypot(dx, dy) || 1;
        const clamped = d > maxReach ? maxReach + (d - maxReach) * 0.25 : d;
        targetX = anchorX + (dx / d) * clamped;
        const minRelY = 48 - stageY;
        const maxRelY = H - 48 - stageY;
        targetY = Math.max(minRelY, Math.min(maxRelY, anchorY + (dy / d) * clamped));
      }

      const dragLift = Math.min(1, Math.hypot(hxSp.v - restPos.x, hySp.v - restPos.y) / 86);
      const targetLift = dragging ? dragLift : active ? 1 : 0;
      const targetCoin = caught ? 1 : 0;

      if (still.matches) {
        hxSp.v = targetX;
        hySp.v = targetY;
        liftSp.v = targetLift;
        coinSp.v = targetCoin;
      } else {
        // Asymmetric spring timing: pulling up has slight weight, hanging back up snaps crisp.
        const posStiff = dragging ? 420 : active ? 165 : 260;
        const posDamp = dragging ? 26 : active ? 19 : 27;
        const liftStiff = active ? 160 : 250;
        const liftDamp = active ? 19 : 27;
        pull(hxSp, targetX, posStiff, posDamp, dt);
        pull(hySp, targetY, posStiff, posDamp, dt);
        pull(liftSp, targetLift, liftStiff, liftDamp, dt);
        pull(coinSp, targetCoin, 150, 16, dt);
      }

      const L = Math.max(0, Math.min(1.1, liftSp.v));
      const C = Math.max(0, Math.min(1.12, coinSp.v));

      const g = canvas.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, W, H);

      const hScale = baseScale + (macroScale - baseScale) * L;

      // Payphone housing recedes back as the handset pulls toward the glass (or as the coin takes over).
      const bodyScale = baseScale * (1 - L * 0.16 - C * 0.18);
      const bodyW = 40 * bodyScale;
      const bodyH = 63 * bodyScale;
      const bodyX = stageX + stageW * 0.06 - bodyW * 0.5 + L * 22;
      const bodyY = stageY - bodyH * 0.5 + L * 18;

      const lcdText =
        currentLook === 'gone'
          ? 'GONE'
          : currentLook === 'denied'
            ? 'MUTE'
            : currentLook === 'timeout'
              ? 'WAIT'
              : currentLook === 'sending'
                ? 'SEND'
                : caught
                  ? '21'
                  : L > 0.2
                    ? 'LIVE'
                    : 'PULL';

      g.save();
      g.globalAlpha = Math.max(0.18, 1 - L * 0.28 - C * 0.72);
      drawPayphoneBody(g, bodyX, bodyY, bodyScale, {
        on: active || L > 0.3 || caught || currentLook === 'sending',
        hookUp: L > 0.12,
        bars,
        lcdText,
        coinFlash: heard || currentLook === 'sending',
        coinInTray: caught,
        activeKey: heard && !still.matches ? Math.floor((now / 110) % 12) : -1,
      });
      g.restore();

      // Subtle idle bob invites dragging; drops away under reduced motion.
      const idleBob = !dragging && currentLook === 'idle' && !still.matches ? Math.sin(now / 580) * 2.5 : 0;
      const kickJolt = active && !still.matches ? snd.kick * 8 : 0;
      const hx = stageX + hxSp.v;
      const hy = stageY + hySp.v + idleBob - kickJolt;
      const tilt = still.matches ? -L * 0.18 : Math.max(-0.52, Math.min(0.52, hxSp.s * 0.0007 - L * 0.18));

      g.save();
      g.globalAlpha = Math.max(0.12, 1 - C * 0.85);
      drawPixelCord(
        g,
        bodyX + 1 * bodyScale,
        bodyY + 56 * bodyScale,
        hx + Math.sin(-tilt) * 16 * hScale,
        hy + Math.cos(tilt) * 16 * hScale,
        Math.max(3, Math.round(baseScale * (0.9 + L * 0.55))),
        34 + L * 22,
      );

      g.translate(hx, hy);
      g.rotate(tilt);
      drawPixelHandset(g, hScale, Math.min(1, L), {
        active: active || L > 0.4,
        heard,
        pulse: Math.max(snd.level * 1.8, heard ? 0.55 : 0.2),
      });
      g.restore();

      // Caught / landed: chunky pixel gold coin rises cleanly centered behind `.face.amount`.
      if (C > 0.02) {
        const radius = Math.min(host.clientWidth, host.clientHeight) * 0.49 * Math.min(1, C);
        const cx = bodyX + bodyW * 0.5 + (stageX - (bodyX + bodyW * 0.5)) * C;
        const cy = bodyY + 14 * bodyScale + (stageY - (bodyY + 14 * bodyScale)) * C;
        drawPixelCoinDisc(g, cx, cy, Math.max(12, radius), Math.max(4, baseScale), {
          glint: still.matches ? -1 : coinGlint(now),
        });
      }
    }

    if (!document.hidden && !still.matches) raf = requestAnimationFrame(draw);
  };

  const startLoop = () => {
    cancelAnimationFrame(raf);
    lastNow = performance.now();
    if (still.matches) draw(lastNow);
    else raf = requestAnimationFrame(draw);
  };
  const onVis = () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else startLoop();
  };
  const onResize = () => still.matches && draw(performance.now());
  document.addEventListener('visibilitychange', onVis);
  still.addEventListener('change', startLoop);
  addEventListener('resize', onResize);
  addEventListener('scroll', onResize, { passive: true });
  startLoop();

  return {
    look(next) {
      currentLook = next;
      if (still.matches) draw(performance.now());
    },
    destroy() {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
      still.removeEventListener('change', startLoop);
      removeEventListener('resize', onResize);
      removeEventListener('scroll', onResize);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerup', onUp);
      host.removeEventListener('pointercancel', onUp);
      host.removeEventListener('click', onClickCapture, true);
      host.classList.remove('payphone-on', 'grabbing');
      canvas.remove();
    },
  };
}
