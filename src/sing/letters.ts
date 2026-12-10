// HUSH MONEY as one mask per letter, so each can rise out of nothing on the landing
// and ring with a note of the song. Returns the letters themselves, spaces left out.

export function splitTitle(title: HTMLElement): HTMLElement[] {
  const text = title.textContent ?? '';
  title.textContent = '';
  const letters: HTMLElement[] = [];
  for (const c of text) {
    const mask = document.createElement('span');
    mask.className = c === ' ' ? 'ch sp' : 'ch';
    const inner = document.createElement('span');
    inner.textContent = c === ' ' ? '' : c;
    mask.append(inner);
    title.append(mask);
    if (c !== ' ') letters.push(inner);
  }
  return letters;
}
