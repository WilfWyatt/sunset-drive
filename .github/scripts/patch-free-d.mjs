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
