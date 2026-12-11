import '../style.css';
import type { Proof, Wallet } from '@cashu/cashu-ts';
import { qrBlob } from '../qrblob';
import { fromHex, MINTS, packSong, SEED_BYTES, toHex, unpackSong, type SongResult } from '../../shared/song';
import { air } from '../air';
import { api } from '../api';
import { chime } from '../chime';
import { encode, warmGgwave, type Mode } from '../ggwave';
import { humanToken, prepare } from '../human';
import { Backdrop } from './backdrop';
import { BTC_MARK, satLabel } from '../btc';
import { footer } from '../footer';
import { intro } from './intro';
import { makePixelCoin, type PixelCoin } from '../coin';
import { splitTitle } from './letters';
import { pyramid } from './pyramid';
import { TitleBells } from './titlebells';
import { scoreOf } from './score';
import { AcousticWarp } from './warp';
import { Waves } from './waves';
import { MACHINES } from './machines';
import { Cast } from './machines/cast';
import { compose, HEIGHT, WIDTH, type Machine } from './machines/machine';
import { render } from './machines/synth';

// The laptop: a strip of four frames under the title. The first holds a QR code
// that opens the listener on a phone; the other three hold an old machine each.
// Tap one and it takes the whole screen and sings: its own noises, then the
// data with the song's tune beneath it, while the sound is drawn leaving it in
// rings. It sings the same song every couple of seconds until a phone claims
// the coins, which it sees at the mint the moment it happens (NUT-17).

const GAP_MS = 1800;
const GIVE_UP_MS = 3 * 60_000;
const POLL_MS = 3000;
// ?modes=alt: every other repeat sings in ggwave's slower normal mode. Off by default.
const MODES: Mode[] = new URLSearchParams(location.search).get('modes') === 'alt' ? ['fast', 'normal'] : ['fast'];

interface Current {
  song: string;
  sats: number;
  mint: string;
  proofs: Proof[];
}

const qr = (text: string) => qrBlob(text);

// The Cashu library is only needed once a song is asked for, so it loads after the page is up.
const cashu = () => import('@cashu/cashu-ts');

function start() {
  const root = document.querySelector<HTMLElement>('#sing')!;
  const listenUrl = `${location.origin}/listen`;
  root.innerHTML = `
    <div class="stage">
      <canvas class="backdrop" aria-hidden="true"></canvas>
      <h1 class="title" aria-label="Hush Money">Hush Money</h1>
      <p class="lede reveal">Money you can hear.</p>
      <a class="pill phone-go reveal" href="/listen">Open the listener</a>
      <p class="phone-go-note reveal">On a laptop, open this page there to play the song.</p>
      <div class="received reveal">
        <div class="coin">
          <span class="disc"></span>
          <p class="amount">${BTC_MARK}<span class="n"></span></p>
        </div>
        <div class="received-side">
          <p class="received-line"><span>Collect call.</span> <span>You collected.</span></p>
          <button class="pill again" type="button">Sing another</button>
        </div>
      </div>
      <div class="show">
        <canvas class="waves" aria-hidden="true"></canvas>
        <canvas class="singer" aria-hidden="true"></canvas>
        <div class="show-scan">
          <p class="show-hint">No phone listening yet? Scan this to catch the bitcoin.</p>
          ${qr(listenUrl)}
        </div>
        <div class="show-words">
          <canvas class="warp-layer" aria-hidden="true"></canvas>
          <p class="show-note" role="status"></p>
          <button class="pill stop" type="button" aria-label="Stop"><span class="stop-sq" aria-hidden="true"></span></button>
        </div>
      </div>
      <div class="steps reveal">
        <section class="step scan">
          <div class="step-copy">
            <span class="num">1</span>
            <p class="step-text">Open this on your phone. Set it down beside this screen.</p>
          </div>
          <div class="step-art">
            ${qr(listenUrl)}
            <canvas class="phone" aria-hidden="true"></canvas>
          </div>
          <a class="pill listen-link" href="/listen">On this phone? Tap to listen</a>
          <div class="says">
            <p class="note status" role="status"></p>
            <button class="quiet volume" type="button">Test the sound</button>
          </div>
        </section>
        <section class="step press">
          <div class="step-copy">
            <span class="num">2</span>
            <p class="step-text">Tap a machine to hear the money.</p>
          </div>
          <div class="cast" role="group" aria-label="Machines"></div>
        </section>
      </div>
    </div>
  `;
  // A touch screen with no hover is a phone: it is the one that listens, so it gets the listen button first.
  if (matchMedia('(pointer: coarse) and (hover: none) and (max-width: 820px)').matches) root.dataset.phone = '';
  if ('phone' in root.dataset) mirrorButton(root.querySelector<HTMLAnchorElement>('.phone-go')!);
  const foot = footer(root);
  // The audio clock as the ear has it. Sound leaves the speakers later than the browser's clock
  // says: a few milliseconds on a laptop's own speakers, two whole seconds on a speaker reached
  // over AirPlay. Every picture runs on this clock, so it waits for the sound it belongs to.
  // Safari doesn't say how late its output is; there the pictures keep the browser's time.
  const late = () => (context ? context.baseLatency + (Number.isFinite(context.outputLatency) ? context.outputLatency : 0) : 0);
  const clock = () => (context ? context.currentTime - late() : 0);
  const title = root.querySelector<HTMLElement>('.title')!;
  const bells = new TitleBells(splitTitle(title));
  const backdrop = new Backdrop(root.querySelector<HTMLCanvasElement>('.backdrop')!);
  const show = root.querySelector<HTMLElement>('.show')!;
  const singerCanvas = root.querySelector<HTMLCanvasElement>('.singer')!;
  const waves = new Waves(root.querySelector<HTMLCanvasElement>('.waves')!, clock);
  const cast = new Cast(root.querySelector<HTMLElement>('.cast')!, singerCanvas, clock, (machine) => void begin(machine));
  const amount = root.querySelector<HTMLElement>('.amount')!;
  const receivedLine = root.querySelector<HTMLElement>('.received-line')!;
  const status = root.querySelector<HTMLElement>('.status')!;
  const showWords = root.querySelector<HTMLElement>('.show-words')!;
  const warpLayer = root.querySelector<HTMLCanvasElement>('.warp-layer')!;
  const showNote = root.querySelector<HTMLElement>('.show-note')!;
  const stopButton = root.querySelector<HTMLButtonElement>('.stop')!;
  const warp = new AcousticWarp(showWords, warpLayer, showNote, stopButton);
  waves.watch((snap) => warp.draw(snap));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let singer: Machine = MACHINES[0]!; // the machine tapped last: it sings, and Sing another has it sing again

  // The caught screen's coin matches the phone's pixel gold coin.
  const coinHost = root.querySelector<HTMLElement>('.coin')!;
  let coin: PixelCoin | null = null;
  let coinShown = false;
  function showCoin(on: boolean) {
    if (on === coinShown) return;
    coinShown = on;
    coin?.destroy();
    coin = null;
    if (!on) return;
    coin = makePixelCoin(coinHost);
    coin.turn();
  }

  // The machine as large as its side of the window lets it be (on a narrow window, the top of
  // it), at a whole number of screen pixels to one of its own, and the rings told where it stands.
  const narrow = matchMedia('(max-width: 820px)');
  function fit() {
    const [wide, tall] = narrow.matches ? [innerWidth * 0.8, innerHeight - 380] : [innerWidth * 0.42, innerHeight - 120];
    const px = Math.max(2, Math.min(10, Math.floor(Math.min(wide / WIDTH, tall / HEIGHT))));
    show.style.setProperty('--px', String(px));
    const box = singerCanvas.getBoundingClientRect();
    if (box.width) waves.place(box.left + singer.mouth[0] * px, box.top + singer.mouth[1] * px, px);
  }
  addEventListener('resize', fit);

  // What the screen says in large type beside the machine, a line to each entry, written so the lines grow.
  const SINGING = ['Money’s', 'talking.', 'Hold your', 'phone close.'];
  const PRACTICE = ['Practice.', 'No coins', 'in this one.'];
  const GETTING = ['Getting', 'you a song.'];
  const CAUGHT_LINES: Record<string, [string, string]> = {
    payphone: ['Collect call.', 'You collected.'],
    modem: ['Noisy line.', 'Clean cash.'],
    computer: ['Soft chime.', 'Hard money.'],
  };
  let words: string[] = [];

  type View = 'ready' | 'asking' | 'singing' | 'caught';
  const taken = (v: string | undefined) => v === 'asking' || v === 'singing'; // the machine has the screen
  function paint(next: View, text: string, bad: boolean) {
    const swapWords = taken(root.dataset.view) && taken(next) && showNote.childElementCount > 0;
    root.dataset.view = next;
    foot.look(next === 'singing' ? 'heard' : next === 'caught' ? 'caught' : 'listening');
    showCoin(next === 'caught');
    cast.show(taken(next) ? singer : null);
    // Everything under the machine is out of reach while it has the screen.
    for (const el of [...root.querySelector('.stage')!.children, root.querySelector('.sitefoot')]) if (el && el !== show) el.toggleAttribute('inert', taken(next));
    stopButton.disabled = next !== 'singing';
    if (taken(next)) {
      pyramid(showNote, next === 'asking' ? GETTING : words);
      const swapTarget = showWords.classList.contains('warped') ? warpLayer : showNote;
      if (swapWords && !still) swapTarget.animate([{ opacity: 0.35, filter: 'blur(2px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    } else showNote.replaceChildren();
    // Before a song: the one thing that makes it fail, said where the machines are.
    status.textContent = next === 'singing' ? words.join(' ') : text || (next === 'ready' ? 'Volume up, no headphones.' : '');
    status.classList.toggle('bad', bad);
    if (taken(next)) fit();
    warp.sync(taken(next));
  }
  addEventListener('resize', () => {
    if (!taken(root.dataset.view)) return;
    pyramid(showNote, root.dataset.view === 'asking' ? GETTING : words);
    warp.sync(true);
  });

  // The tapped machine grows from its place in the row to the middle of the screen, and goes
  // back the same way: the browser moves one picture into the other. Where it can't, or with
  // reduced motion, the screen just changes.
  let moves = 0;
  function view(next: View, text = '', bad = false, instant = false) {
    const opening = taken(next);
    const row = cast.pictureOf(singer);
    if (instant || opening === taken(root.dataset.view) || next === 'caught' || still || !document.startViewTransition) return paint(next, text, bad);
    // Only one thing on the page may be called the machine at a time, and a tap can cut the last move short.
    const mine = ++moves;
    for (const machine of MACHINES) cast.pictureOf(machine).style.removeProperty('view-transition-name');
    if (opening) row.style.setProperty('view-transition-name', 'machine');
    const moved = document.startViewTransition(() => {
      paint(next, text, bad);
      row.style.setProperty('view-transition-name', opening ? 'none' : 'machine');
    });
    moved.ready.catch(() => {}); // cut short: the screen has changed all the same
    const done = () => mine === moves && row.style.removeProperty('view-transition-name');
    moved.finished.then(done, done);
  }

  let current: Current | null = null;
  let context: AudioContext | null = null;
  let quit: (() => void) | null = null;
  const stopSinging = () => quit?.();

  // Samples on their way to the speakers. Dev only: ?air sings to the other tab alone, and keeps the speakers quiet.
  function speakers(ctx: AudioContext, samples: Float32Array<ArrayBuffer>) {
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.copyToChannel(samples, 0);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const out = ctx.createGain();
    if (air && new URLSearchParams(location.search).has('air')) out.gain.value = 0;
    source.connect(out).connect(ctx.destination);
    return source;
  }

  const wallets = new Map<string, Promise<Wallet>>();
  function walletFor(mint: string): Promise<Wallet> {
    let wallet = wallets.get(mint);
    if (!wallet) {
      wallet = (async () => {
        const { Wallet } = await cashu();
        const w = new Wallet(mint, { unit: 'sat' });
        await w.loadMint();
        return w;
      })();
      wallet.catch(() => wallets.delete(mint));
      wallets.set(mint, wallet);
    }
    return wallet;
  }

  // Calls `onSpent` once the phone's claim lands. The mint pushes it (NUT-17);
  // if the socket fails, asking every few seconds (NUT-07) takes over.
  async function watch(c: Current, onSpent: () => void): Promise<() => void> {
    const wallet = await walletFor(c.mint);
    let poll = 0;
    let cancel: (() => void) | null = null;
    const pollInstead = () => {
      poll ||= window.setInterval(async () => {
        const states = await wallet.checkProofsStates(c.proofs).catch(() => []);
        if (states.some((s) => s.state === 'SPENT')) onSpent();
      }, POLL_MS);
    };
    try {
      cancel = await wallet.on.proofStateUpdates(c.proofs, (p) => p.state === 'SPENT' && onSpent(), pollInstead);
    } catch {
      pollInstead();
    }
    return () => {
      cancel?.();
      clearInterval(poll);
    };
  }

  async function sing(c: Current, machine: Machine) {
    context ??= new AudioContext();
    await context.resume();
    const ctx = context;
    const bytes = fromHex(c.song)!;
    const raw = await Promise.all(MODES.map((m) => encode(bytes, ctx.sampleRate, m)));
    const scores = await Promise.all(MODES.map((m) => scoreOf(bytes, m)));
    // Each mode two ways: the first time through opens with the machine's intro, the rest go straight to its lead.
    const plays = raw.map((data, i) =>
      [true, false].map((first) => {
        const play = compose(machine, bytes, data, ctx.sampleRate, first);
        return {
          play,
          seconds: play.samples.length / ctx.sampleRate,
          beats: scores[i]!.map((b) => ({ ...b, t: b.t + play.dataAt })),
        };
      }),
    );
    let caught = false;
    // Listening for the claim starts now but isn't waited for: it needs the mint's keys and a
    // socket, which takes seconds, and the song should not wait on it. A phone can only claim
    // once it has heard the song, which is longer than that. A practice song has no coins to watch.
    const practice = !c.proofs.length;
    const watching = practice ? Promise.resolve(() => {}) : watch(c, () => {
      if (caught) return;
      caught = true;
      quit?.();
      current = null;
      amount.querySelector('.n')!.textContent = String(c.sats);
      amount.style.setProperty('--chars', String(`₿${c.sats}`.length));
      amount.setAttribute('aria-label', satLabel(c.sats));
      const [line1, line2] = CAUGHT_LINES[machine.id] ?? CAUGHT_LINES.payphone!;
      receivedLine.replaceChildren(
        Object.assign(document.createElement('span'), { textContent: line1 }),
        ' ',
        Object.assign(document.createElement('span'), { textContent: line2 }),
      );
      backdrop.caught();
      bells.settle();
      speakers(ctx, render(machine.caught.sounds, ctx.sampleRate, machine.caught.seconds)).start();
      view('caught', 'Caught.');
    });
    const stopWatching = () => void watching.then((stop) => stop(), () => {});

    words = practice ? PRACTICE : SINGING;
    view('singing');
    let source: AudioBufferSourceNode | null = null;
    let gap = 0;
    let round = 0;
    const once = () => {
      const { play, seconds, beats } = plays[round % plays.length]![round ? 1 : 0]!;
      round++;
      source = speakers(ctx, play.samples);
      source.onended = () => (gap = window.setTimeout(once, GAP_MS));
      // A moment ahead, so the pictures and the sound start together.
      const at = ctx.currentTime + 0.05;
      waves.loop(at, play, beats, seconds);
      cast.play(at, seconds, play.sounds, beats);
      source.start(at);
      air?.postMessage({ samples: play.samples, sampleRate: ctx.sampleRate });
    };
    const giveUp = window.setTimeout(() => {
      quit?.();
      view('ready', 'Nobody caught it. Tap a machine to sing it again.');
    }, GIVE_UP_MS);
    quit = () => {
      quit = null;
      if (source) source.onended = null;
      source?.stop();
      clearTimeout(gap);
      clearTimeout(giveUp);
      waves.rest();
      cast.rest();
      stopWatching();
    };
    once();
    // If the mint can't be reached the laptop could never say "Caught", so say so instead of singing on.
    watching.catch((e) => {
      console.error(e);
      if (!quit) return; // already stopped or caught
      quit();
      view('ready', "Couldn't sing. Try again.", true);
    });
  }

  // The sound check: the title's three bells, so the volume is right before a song. A click on the title rings them too.
  const soundCheck = () => {
    if (quit || starting) return;
    context ??= new AudioContext();
    void context.resume();
    speakers(context, chime(context.sampleRate)).start();
    bells.chime(late());
  };
  title.addEventListener('click', soundCheck);
  root.querySelector('.volume')!.addEventListener('click', soundCheck);

  // A song with nothing in it: the right shape and a random seed, for the test mint.
  const practiceSong = (): Current => ({ song: toHex(packSong(MINTS[1]!, crypto.getRandomValues(new Uint8Array(SEED_BYTES)))), sats: 0, mint: MINTS[1]!, proofs: [] });

  // A tap on a machine: it takes the screen, a song is fetched if none is waiting, and it sings.
  // One song at a time: a second tap while the first is starting is ignored.
  let starting = false;
  async function begin(machine: Machine) {
    if (starting || quit) return;
    starting = true;
    singer = machine;
    // Made inside the tap: browsers only play sound after one.
    context ??= new AudioContext();
    view('asking');
    try {
      if (!current) {
        try {
          const r: SongResult = await api.song(await humanToken());
          const song = unpackSong(fromHex(r.song)!);
          if (!song) throw new Error("That song didn't come out right.");
          const { normalizeProofAmounts } = await cashu();
          current = { song: r.song, sats: r.sats, mint: song.mint, proofs: normalizeProofAmounts(r.proofs) };
        } catch (e) {
          // On a developer's machine a refusal (the day's cap, an empty pool) still gets a song to
          // hear and see, with no coins in it. It isn't kept, so the next tap asks for a real one again.
          if (!import.meta.env.DEV) return view('ready', (e as Error).message, true);
        } finally {
          prepare();
        }
      }
      await sing(current ?? practiceSong(), machine);
    } catch (e) {
      console.error(e);
      stopSinging();
      view('ready', "Couldn't sing. Try again.", true);
    } finally {
      starting = false;
    }
  }
  root.querySelector('.again')!.addEventListener('click', () => void begin(singer));

  const stop = (instant = false) => {
    if (!quit) return; // nothing is singing: still fetching, or already stopped
    quit();
    view('ready', '', false, instant);
  };
  stopButton.addEventListener('click', () => stop());
  addEventListener('keydown', (e) => e.key === 'Escape' && stop(true));

  view('ready');
  warmGgwave();
  void cashu().catch(() => {}); // fetched now, so it's there by the first tap
  prepare();
  void intro(root);
  import('./phone3d').then((m) => m.phone(root.querySelector<HTMLCanvasElement>('.phone')!)).catch(() => root.querySelector('.phone')?.setAttribute('hidden', ''));
}

start();

// The phone's button is a little mirror ball: flat square tiles in a few dark greys, a few of
// them catching the light now and then. A tap sends a flash outward from the finger, then goes:
// about a third of a second in all, so the page doesn't feel slow to answer.
function mirrorButton(btn: HTMLAnchorElement) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const label = btn.textContent;
  const TILE = 12;
  const build = () => {
    btn.querySelector('.mirror')?.remove();
    const { width, height } = btn.getBoundingClientRect();
    if (!width) return;
    const cols = Math.ceil(width / TILE);
    const rows = Math.ceil(height / TILE);
    const grid = document.createElement('span');
    grid.className = 'mirror';
    grid.setAttribute('aria-hidden', 'true');
    grid.style.gridTemplateColumns = `repeat(${cols}, ${TILE}px)`;
    grid.style.gridTemplateRows = `repeat(${rows}, ${TILE}px)`;
    for (let i = 0; i < cols * rows; i++) {
      const t = document.createElement('i');
      t.dataset.shade = String(Math.floor(Math.random() * 3));
      if (!calm) {
        if (Math.random() < 0.2) {
          // Flickers on its own, quick and uneven
          t.className = 'glint';
          t.style.animationDuration = `${0.9 + Math.random() * 2}s`;
          t.style.animationDelay = `${-Math.random() * 3}s`;
        } else {
          // A slow diagonal sheen: each tile lights as the band passes it
          t.className = 'sheen';
          t.style.animationDelay = `${((i % cols) * 14 + Math.floor(i / cols) * 40) / 1000}s`;
        }
      }
      grid.append(t);
    }
    btn.prepend(grid);
  };
  btn.innerHTML = `<span class="phone-go-label">${label}</span>`;
  build();
  new ResizeObserver(build).observe(btn);

  btn.addEventListener('click', (e) => {
    if (calm || e.metaKey || e.ctrlKey || e.shiftKey || btn.classList.contains('went')) return;
    e.preventDefault();
    btn.classList.add('went');
    const r = btn.getBoundingClientRect();
    const x = e.clientX ? e.clientX - r.left : r.width / 2;
    const y = e.clientY ? e.clientY - r.top : r.height / 2;
    btn.querySelectorAll<HTMLElement>('.mirror i').forEach((t) => {
      const d = Math.hypot(t.offsetLeft + TILE / 2 - x, t.offsetTop + TILE / 2 - y);
      t.style.animation = `tile-flash 0.3s steps(1, end) ${Math.round(d * 0.5)}ms both`;
    });
    setTimeout(() => (location.href = btn.href), 360);
  });
}
