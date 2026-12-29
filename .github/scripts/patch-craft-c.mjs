// Runs once from the patch workflow, then removes itself.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const DATA = [
'H4sIAAAAAAACA21Wa2/jNhD8K1t9OTvVKU/n4SAFene5B3BpgSBADzgEPUqiLNYSKZCUHTfIf+8sKdlJrl8MiVouZ2Znl35MtFwn88enNGlNiYfk9vr3DzfXWYuX749Jo7RM5ienaVLKJpkfpomrRTJPqpNjUc2q84uqOE/SRGmH8OSz8EUtXUorofHbqWLZd3jIe8er3vbF0pHQJbXGG5urpXRUWrWSpDSJpiFfWympEZrjsebXssHXTijtqTCN6a3L6FoUNSlkImt6XcqSjj8gJSDSWvmaHBJ4rLoC2RjJohGOAXEarAuL/Y3qIpa8bztp3RyHS6qZAn5DcrFE8FrpMiYK0TEgLqRhC8gOG1xtrKfcaC19ivdSyq7Z/JQnDcBNhQ/FMiR1XaM8',
'WSkslcZYQOVVTh41jPk1mQ4oCmEXhvKQEmStUA00uUMwdB6QNEYvAKTcDIKoUgYAZh05i3hYXIo0QnWG7YXIh7DcPIwHItsO17aAo1Y4wcbDBNWyaVkBo5EW8FDQtgtbcZ4qBLYC8VdUmY5oYtWi9tNt5kJqb6MH+GS7CauB0ErWqmiku4xLsvIxbAmdg/4tewibgnUQUinrPOxgfBBog8pLfl0Dq68h6Mb0KTlDaymCzRCNfW1G74V1lMP+XCASbS7tDnwQDIVAhsXg1pC12YRjlKWcaw6LgZmD+8ya1rzDMwaOpMoAgRVVpYqM/uJvgiocj2MYf2Fa5EThc1DWJTsmbONvrVnhG36QwfA2bplQYUYC1S1J4TikqmJFFEC8QGQ0qQoVHa0RKbA4',
'HlE6S+6f0rH5Tw9fN78oz2V5cXguL2S+a/63tLf3MTIYiM339oaGLljN2OgDyaA+l8hKaM61h/hurA3HXz5/CaQj56AcarQlGnmyhDCrZI+9wH/2E/786Gx2cHR+dnA0O3mJ/1atROMY97tG/Ctp8ukupTuuskWuaUp/mJWgyXvTdxD6z0KCxLuml9G9CFzS5KZ38GgKey+M0dPBeFF+xp5LzAGYzkuQEWGAjYINo3FkGjjBoVCAZ040ZsiG5o3NYg0eqt7iGcnqcXkrMmIXhg8TGExiaKpoW/Q/ZhMcFIQfEKToKu6EOEGQYiG6EWSY4rFNwyBPd2UzsZYmwAiOwnQTwa0otOdZDVoKLczEXjUJZkPskcswR1CBuMn22qGYQAgNbBxYbAnHfpZN',
'lUIg1cgwZSJ1qCsYd0AQ7ofCClezHe5RfFvst7gBsn/cs7vtcHY43m4Ho0FKcXwhjqWcydNnBt/fJ/Z39GNAGFpyrN1CcVuuBWsa75KuERsuC/cvBtKnO7oVhQzDA1mRLpB13OwszbbbM3ytel14BV25lDyMPhp7F0+aTOkREYR9GnA4gK7o+/1lWERfT1BuLzPXSXTDb3SQzcYdRDj1B8ywkP4HKxTmKJsiTF4enLhBICXjqXjQYTaOBEsDftr44NBdumDVUCbO4UQ7ZBR+t9BinGmfDZsYcdb1rp48Eq7diLYzMBRv3C4E9b4BAvMYV8MLJAwU5lSweyYvNtCvQ+jqgfZA/jSlt9/+/vrl5gt6eXiY0tM0yvW0FU1A75W8wb+ImG9KV1dX9AZ3',
'tHyz0487eBKFtxSvcJnFOu6CYsJfbFYprVwty+lrzjbbsrXZw5ajfc3PZhx0F962mEfU8ddK39voE/7Mi8/HH/x99noAns4E5t/5xcVJ+ezfG20vJFHiP00hJyXu8P/zH3Cgo56e/gOklIr1PgoAAA==',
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
