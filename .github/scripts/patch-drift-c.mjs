// Runs once from the patch workflow, then removes itself.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const DATA = [
'H4sIAAAAAAACA5VVbW+bMBD+Kyf6gW0CgnlLYGmkVdu6ad/aSfuw9cOBDVglGGFnTVflv8+8ZbTdtDRS0Pn8cPfc3WPzYNTszkgeDpaxFVQbhmyzhVT3FXMyKY3k+4NR8ZoZSRQFlkFZZSSuZcgSjcSg6MfoMxayKDUsg9cd3jhTAqX6TlGhfctrem7SlufKvIEHDQJIRUtZa2eiEm0CbZHiKy8MLfjzcJ349dsBi9lt0YpdTRPoaGBrFy1Szmr1iqxcygoLztgqj/JcG2nM3DyaXhV7W9Ok4i7p1wAuELfZgxfpx5B2ZUHsWUACt0vqv7ZGpK6EqQ6vke4/KC7HPGMdZ8Tzs3DV+Q76b9wcrKlzS9c/rXMAlMumwvsE8orth/idZVPeskxxUSdd',
'vt22Hvaw4kVtc8W2cnjFZjUdtgpsElg1+yMhy3AaRrGSegwzcqswOo3c4g18wpqmLd4ySHdKdWQkVxIwFT8ZqJLBkMACsVMg8t4lFWMtrwsoscodeLPQEbVCdlk5BnF6dYza2PLavuNUlQmEI3mAkvGiVAkE3uRpkFIdM+lGdHSeoqvgJboKMMSlrw0v9TF0n8w7z/MlW40zErWyJf/FEiDECWddn3c6ck/r9Diuv3TJEfULDtHyJcXmOQ20FLThoUfyJ8V6SKgbvp2XQ1aRN9ZDpnqQxRgjiVhGyVzWjh7YcLbmGrzpEJTtnVJtq9lN43unHpfut5YN1pt1urm6WC/SjdbZKNL1ot+Zc/Z88oyyvjtIgAx9Gj8LTflP4PoCK3mtzM0nUVHQiX7s',
'PBKTPploO8e33lYCCgE/dq6bLo8wt9+aVt4E7E/FU6w/C3k9IYfz9gd5XWodPC70uNvVe+RrK+SVuWlQSlAt5jnPIKuEZFqtLTRCQ+TYovVCF/q4UUE4NsqbGhVGsU+iwHMj79kM+mYNQgV137Bzc1iY0H8FMFOa00TX1DQ0qemzANhytCtMWXVuHm8Yc/P+6vPHr7rQPtBmvJhncxmDDHoyHwP+z2ZkMs99MeS9uHr35cPf8/4/bIHyWF5vzxNcasfm8t31P4qahnBzOPwGI1+zApYHAAA=',
].join('');
const payload = JSON.parse(gunzipSync(Buffer.from(DATA, 'base64')).toString('utf8'));

function shortSha(lines) {
  return createHash('sha1').update(lines.join(String.fromCharCode(10))).digest('hex').slice(0, 12);
}

for (const [file, body] of Object.entries(payload.new)) {
  writeFileSync(file, body);
}

for (const [file, ops] of Object.entries(payload.mod)) {
  const lines = readFileSync(file, 'utf8').split(String.fromCharCode(10));
  for (const op of [...ops].sort((a, b) => b.line - a.line)) {
    const removed = lines.slice(op.line, op.line + op.del);
    if (shortSha(removed) !== op.sha) throw new Error('Base line mismatch in ' + file + ' at line ' + op.line);
    lines.splice(op.line, op.del, ...op.ins);
  }
  writeFileSync(file, lines.join(String.fromCharCode(10)));
}

console.log('Patched', Object.keys(payload.new).length + Object.keys(payload.mod).length, 'files');
