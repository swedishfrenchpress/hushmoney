// Corepix, the face of the big words, is licensed from Drizy Studio, so its file
// is kept out of this repository (.gitignore). This puts it in place for a build:
//
//   - if public/fonts/Corepix.woff2 is already there (a developer's own copy), nothing to do;
//   - else if COREPIX_WOFF2 holds the file in base64 (set on the host that builds), it is written;
//   - else the build goes on without it, and the big words fall back to Olline.
//
// To make the value for the host:  base64 -i public/fonts/Corepix.woff2 | pbcopy

import { existsSync, writeFileSync } from 'node:fs';

const file = new URL('../public/fonts/Corepix.woff2', import.meta.url);
const packed = process.env.COREPIX_WOFF2?.trim();

if (existsSync(file)) {
  console.log('corepix: already in public/fonts');
} else if (packed) {
  const bytes = Buffer.from(packed, 'base64');
  // A woff2 file opens with the letters wOF2: anything else is a mangled value, not a font.
  if (bytes.subarray(0, 4).toString('latin1') !== 'wOF2') throw new Error('COREPIX_WOFF2 is set but is not a woff2 file in base64.');
  writeFileSync(file, bytes);
  console.log(`corepix: written from COREPIX_WOFF2 (${bytes.length} bytes)`);
} else {
  console.warn('corepix: no font file and no COREPIX_WOFF2. The big words will be set in Olline.');
}
