import type { WaveSnapshot } from './waves';

// Acoustic warp for the singing words and circular stop icon. Reads the same
// live ring pressure array that `Waves` draws on the background canvas, and
// refracts the pyramid typography and circular stop button radially along each
// passing wavefront via a small WebGL pass (with a 2D slice fallback). With
// reduced motion, this stays inert and the real DOM renders straight through.

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  v_uv.y = 1.0 - v_uv.y;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_src;
uniform sampler2D u_rings;
uniform vec2 u_origin;
uniform vec2 u_size;
uniform vec2 u_mouth;
uniform float u_cell;
uniform float u_ringLen;

float waveAt(float distPx) {
  float idx = clamp(distPx / max(1.0, u_cell), 0.0, u_ringLen - 1.0) / max(1.0, u_ringLen - 1.0);
  return texture2D(u_rings, vec2(idx, 0.5)).r * 2.0 - 1.0;
}

void main() {
  vec2 world = u_origin + v_uv * u_size;
  vec2 delta = world - u_mouth;
  float dist = max(1.0, length(delta));
  vec2 dir = delta / dist;

  float w0 = waveAt(dist);
  float w1 = waveAt(dist - u_cell * 1.5);
  float grad = w0 - w1;

  vec2 perp = vec2(-dir.y, dir.x);
  vec2 dispPx = dir * (w0 * 10.5) + perp * (grad * 5.0);
  vec2 uv = v_uv - dispPx / u_size;

  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    gl_FragColor = vec4(0.0);
    return;
  }
  gl_FragColor = texture2D(u_src, uv);
}`;

function drawCircularStop(ctx: CanvasRenderingContext2D, cx: number, cy: number, diameter: number, hovered: boolean, pressScale: number) {
  ctx.save();
  ctx.translate(cx, cy);
  if (pressScale !== 1) ctx.scale(pressScale, pressScale);
  const r = diameter / 2;

  ctx.beginPath();
  ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
  if (hovered) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#202020';
    ctx.stroke();
  } else {
    ctx.fillStyle = '#202020';
    ctx.fill();
  }

  ctx.fillStyle = hovered ? '#202020' : '#7bfb70';
  const side = diameter * 0.31;
  ctx.beginPath();
  ctx.roundRect(-side / 2, -side / 2, side, side, 3);
  ctx.fill();
  ctx.restore();
}

export class AcousticWarp {
  private src = document.createElement('canvas');
  private gl: WebGLRenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private srcTex: WebGLTexture | null = null;
  private ringTex: WebGLTexture | null = null;
  private ringBytes = new Uint8Array(256 * 4);
  private uOrigin: WebGLUniformLocation | null = null;
  private uSize: WebGLUniformLocation | null = null;
  private uMouth: WebGLUniformLocation | null = null;
  private uCell: WebGLUniformLocation | null = null;
  private uRingLen: WebGLUniformLocation | null = null;
  private stillQuery = matchMedia('(prefers-reduced-motion: reduce)');
  private hovered = false;
  private pressed = false;
  private pressScale = 1;
  private lastNow = performance.now();
  private dirty = true;
  private shown = false;
  private active = false;
  private cw = 0;
  private ch = 0;
  private dpr = 1;

  constructor(
    private wrap: HTMLElement,
    private canvas: HTMLCanvasElement,
    private note: HTMLElement,
    private stopButton: HTMLButtonElement,
  ) {
    this.stillQuery.addEventListener('change', () => this.sync(this.shown));
    if (!this.stillQuery.matches) {
      this.gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
      if (this.gl) this.initGl(this.gl);
    }

    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    stopButton.addEventListener('pointerenter', () => {
      if (!fine.matches) return;
      this.hovered = true;
      this.dirty = true;
    });
    stopButton.addEventListener('pointerleave', () => {
      this.hovered = false;
      this.pressed = false;
      this.dirty = true;
    });
    stopButton.addEventListener('pointerdown', () => {
      this.pressed = true;
      this.dirty = true;
    });
    stopButton.addEventListener('pointerup', () => {
      this.pressed = false;
      this.dirty = true;
    });
    stopButton.addEventListener('pointercancel', () => {
      this.pressed = false;
      this.dirty = true;
    });
    void document.fonts.ready.then(() => {
      this.dirty = true;
    });
  }

  private initGl(gl: WebGLRenderingContext) {
    const compile = (type: number, code: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, code);
      gl.compileShader(sh);
      return sh;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    this.prog = prog;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const mkTex = (unit: number) => {
      const t = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };
    this.srcTex = mkTex(0);
    this.ringTex = mkTex(1);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_src'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_rings'), 1);
    this.uOrigin = gl.getUniformLocation(prog, 'u_origin');
    this.uSize = gl.getUniformLocation(prog, 'u_size');
    this.uMouth = gl.getUniformLocation(prog, 'u_mouth');
    this.uCell = gl.getUniformLocation(prog, 'u_cell');
    this.uRingLen = gl.getUniformLocation(prog, 'u_ringLen');
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Called whenever the pyramid text, stop button disabled state, or viewport changes. */
  sync(shown: boolean) {
    this.shown = shown;
    this.active = shown && !this.stillQuery.matches;
    if (this.active && !this.gl) {
      this.gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
      if (this.gl) this.initGl(this.gl);
    }
    this.wrap.classList.toggle('warped', this.active);
    this.dirty = true;
  }

  private rasterize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cw = Math.round(rect.width);
    this.ch = Math.round(rect.height);

    this.src.width = Math.round(this.cw * this.dpr);
    this.src.height = Math.round(this.ch * this.dpr);
    this.canvas.width = this.src.width;
    this.canvas.height = this.src.height;

    const g = this.src.getContext('2d')!;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.cw, this.ch);

    const noteCs = getComputedStyle(this.note);
    g.fillStyle = '#202020';
    g.textBaseline = 'alphabetic';
    for (const span of this.note.querySelectorAll<HTMLElement>('span')) {
      const r = span.getBoundingClientRect();
      if (!r.width) continue;
      const sc = getComputedStyle(span);
      const size = parseFloat(sc.fontSize);
      g.font = `${noteCs.fontWeight} ${size}px ${noteCs.fontFamily}`;
      g.fillText((span.textContent ?? '').toUpperCase(), r.left - rect.left, r.top - rect.top + size * 0.74);
    }

    if (!this.stopButton.disabled) {
      const br = this.stopButton.getBoundingClientRect();
      if (br.width) {
        drawCircularStop(g, br.left - rect.left + br.width / 2, br.top - rect.top + br.height / 2, br.width, this.hovered, this.pressScale);
      }
    }

    if (this.gl && this.srcTex) {
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      this.gl.activeTexture(this.gl.TEXTURE0);
      this.gl.bindTexture(this.gl.TEXTURE_2D, this.srcTex);
      this.gl.pixelStorei(this.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
      this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, this.src);
    }
    this.dirty = false;
  }

  draw(snap: WaveSnapshot) {
    if (!this.active) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastNow) / 1000);
    this.lastNow = now;
    const targetScale = this.pressed ? 0.95 : 1;
    if (Math.abs(this.pressScale - targetScale) > 0.001) {
      this.pressScale += (targetScale - this.pressScale) * (1 - Math.exp(-28 * dt));
      if (Math.abs(this.pressScale - targetScale) <= 0.001) this.pressScale = targetScale;
      this.dirty = true;
    }
    if (this.dirty) this.rasterize();
    if (!this.cw || !this.ch) return;

    const rect = this.canvas.getBoundingClientRect();
    if (this.gl && this.prog && this.ringTex) {
      const gl = this.gl;
      const n = Math.max(2, snap.rings.length || 2);
      if (this.ringBytes.length !== n * 4) this.ringBytes = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        const v = snap.active && snap.rings.length ? snap.rings[i]! : 0;
        const b = Math.max(0, Math.min(255, Math.round((v * 0.5 + 0.5) * 255)));
        this.ringBytes[i * 4] = b;
        this.ringBytes[i * 4 + 1] = b;
        this.ringBytes[i * 4 + 2] = b;
        this.ringBytes[i * 4 + 3] = 255;
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.ringTex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.ringBytes);

      gl.useProgram(this.prog);
      gl.uniform2f(this.uOrigin, rect.left, rect.top);
      gl.uniform2f(this.uSize, rect.width, rect.height);
      gl.uniform2f(this.uMouth, snap.from.x, snap.from.y);
      gl.uniform1f(this.uCell, snap.cell);
      gl.uniform1f(this.uRingLen, n);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return;
    }

    const g = this.canvas.getContext('2d');
    if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!snap.active || !snap.rings.length) {
      g.drawImage(this.src, 0, 0);
      return;
    }
    const slice = Math.max(3, Math.round(4 * this.dpr));
    for (let y = 0; y < this.canvas.height; y += slice) {
      const wy = rect.top + y / this.dpr;
      const wx = rect.left + rect.width * 0.4;
      const dx = wx - snap.from.x;
      const dy = wy - snap.from.y;
      const dist = Math.hypot(dx, dy) || 1;
      const r = Math.min(snap.rings.length - 1, Math.max(0, Math.round(dist / Math.max(1, snap.cell))));
      const ox = (dx / dist) * snap.rings[r]! * 10 * this.dpr;
      g.drawImage(this.src, 0, y, this.canvas.width, slice, ox, y, this.canvas.width, slice);
    }
  }
}
