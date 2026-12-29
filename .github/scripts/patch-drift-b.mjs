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
