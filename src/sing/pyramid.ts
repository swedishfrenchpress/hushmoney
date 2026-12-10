// Words set as a pyramid: each line a fixed step wider than the one above it,
// down to the last, which is as wide as the type's own size makes it. The
// lines are written to grow; each is then sized so its width lands exactly on
// its step, so against a left edge the right side steps out evenly. The sizes are in ems, so the
// pyramid scales with whatever font size its host is given.

const STEP = 0.18; // each line is this much of the last line's width narrower than the next

export function pyramid(host: HTMLElement, lines: string[]) {
  // A space between the lines, so the text still reads as a sentence to a screen reader.
  host.replaceChildren(
    ...lines.flatMap((words, i) => {
      const line = document.createElement('span');
      line.textContent = words;
      return i ? [' ', line] : [line];
    }),
  );
  const fit = () => {
    const spans = [...host.querySelectorAll<HTMLElement>('span')];
    for (const s of spans) s.style.fontSize = '';
    const widths = spans.map((s) => s.getBoundingClientRect().width);
    const full = widths.at(-1) ?? 0;
    if (!full || widths.some((w) => !w)) return; // not on the screen yet
    // The foot may not be wider than there is room for.
    const room = Math.min(1, (host.parentElement?.clientWidth ?? full) / full);
    spans.forEach((s, i) => (s.style.fontSize = `${((full * (1 - STEP * (spans.length - 1 - i))) / widths[i]!) * room}em`));
  };
  fit();
  // Measured again once the type has loaded: a fallback face has other widths.
  void document.fonts.ready.then(() => host.isConnected && host.textContent === lines.join(' ') && fit());
}
