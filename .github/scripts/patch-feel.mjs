// Runs once from the patch workflow, then removes itself.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const data = [
  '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',
  'jfv/AUbAhJbEaQAA',
].join('');

// The block list is gzip plus base64, so this file has no literal quote or
// backslash and stays small.
const pairs = JSON.parse(gunzipSync(Buffer.from(data, 'base64')).toString('utf8'));

function patch(file, list) {
  let text = readFileSync(file, 'utf8');
  for (const [before, after] of list) {
    const at = text.indexOf(before);
    if (at < 0) throw new Error('Missing block in ' + file + ': ' + before.slice(0, 70));
    if (text.indexOf(before, at + 1) >= 0) throw new Error('Block is not unique in ' + file + ': ' + before.slice(0, 70));
    text = text.slice(0, at) + after + text.slice(at + before.length);
  }
  writeFileSync(file, text);
}

for (const [file, list] of Object.entries(pairs)) patch(file, list);
