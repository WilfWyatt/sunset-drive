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
