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
