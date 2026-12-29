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
