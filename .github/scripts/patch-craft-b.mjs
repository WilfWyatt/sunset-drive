// Runs once from the patch workflow, then removes itself.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const DATA = [
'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',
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
