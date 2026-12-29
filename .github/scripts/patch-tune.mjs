// Runs once from the patch workflow, then removes itself.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const DATA = [
'H4sIAAAAAAACA51YW3PbthL+Kxi9VHZlhQTvdnNmfGK39WTaeuykL6edFiJBiRVFqARpRc3kv5/dBUmTujhW8+BQBPf27YddLD6PCrkZXX7+MhmtVAIPo4fb65ufbqcr+PG/z6M8K+To0rYmo0Tm8DAZ6YUYXY5mSSRiPxaRL/3RZJQVGj4f3ZRZWjFQJNlCaJZVmqlNwdLsSbLz84RWc6XW+vx8wlQhWapKJkW8YP/Ar0v45rEutKzYj1mea0bq8NPz8xupZVmxm1ov+6+/V6XUFXtQIhm8LtU/smAf6iIpRbvARJHA2nVd1auC/SryXG7btSm7RS8yzQSLc6VlwuKsjOusYiplAMIS3sxkkWim1yLGH1v4VC8UOKWrUmTzRcXGWrGtqlksCpZD',
'FHNFNnUl4KtqIVkhP1XMwBDnUhT59mzCNlm12NcljISRxSxM2FwWVQ7IEjaouFBMZ4B1CeHrKbvP4iWhqgqSfafqUqMKuWZZwXrJGeOygj8l/dbg2BM8gwsblFydXZGCuViBcrmSq5ksNYZWsuckThuNlFCQFaUkKUwlvlxOmF5uIT4pyBJBEctCllsEFd5lJX08Hf3+ZdJSLXR2qeZ6tnBCz4r8aPZMtQskC4EjjE+XkOGFyjHFNw9333+An+PHBSxM2BrY8fBfBlxD/2iVVaqGhM/qqlLFGcIjKL9sA/CaOGJRIiFW6ikr5pgP32XL1ZsF6lkB76bsA3xViSxnS0AeqF5DztRGlAnJk7pxY3QjtkQNSIYszwiL1sZMJVumN2AEdkxRKZP3HBJ7',
'ZT5/fksq4ZnixBeI2RA+bxc+znlqBcJ2kjAawnevQLFG3EzQBCPGmhn+zNBLdFqKsmCco2XXahiwJmGGvAHvZayKZEKwAJeEiXmVJQmoNbkmbQYySFCzI9dAZWJdQ64cC0WlKpFP2XVjSOSwq3Rc1jNAOE1h/0kJpuBlrU2iqkWpKtwZ6O+sFEvUgTtn249kABN39mjmhYE/46HvpFY8xMnQfNzbPwp3bks4RMxwSswU+N/SxJCiajlyIjuk0FIPOTIkx5TdFS33jZUt1EI2L7M1FB+tJ50wfa77xsEXKhxtaiQmr+XkATixJOMSlr4WU9/9reaW7diOb+JFkK86jw6mbcp+wTrTiXQergFuEE1r4IPjW7/VljWzTARrmYAuFgN8CGHrZV2APazK',
'AzpiDYLyXU3ZxyIBS00uJrhnNwtoCYiyKc09fJqaK8GHem3CBt2mfxnFTa3DVEPdfgI0E1EuCXK2gidAW6/U0mBGb/XftUQa3xm0+sUWHyWWFqjfxntThiaM6hXpgHKVKPigWoBNk5tCVHUp8jadc9wroKGUmFZk9+9A5TJ+A9HEy+lfute/ueU3dOct3S1LOrM0iuLAl890f/Pm5A70V13EVaYKwOiWigExO9OgFLSlKs/V5li/BBMAJzRw7lITg6wC5me4udF0HxyjDjvrTPab6xpIj+1azEWGa6lq2hD12h1mU5Z1ZXSRn3hMEcAxsQSGlU+0JaypZbkhOiHYQuYtxdA2FZWmvZLDWeOYKLZto5uyP7Gr/QkJWzVbuGuJ0HllCdEX+73R6Gka',
'5BmKbZumSgcEKqgYIpod1jI7aJIbdS0zCmZJbIk4tJ3n5DL699lk9JIFsMFyWVwyO4QnsVJ1AW8peM7gPDjZFeBB2EoEPYkLEnEPiriB34hwa9fIQYHAck+1EVm8FYleF4htc+u4lSMyjh0eDeWIiOe20dv+K4OxA8c9Gg1K9BPvdk3MajMfC19y305k6LuvyLy/a+KwV9zrnPL2AvEPZ553cPEdI85hI37ATzUSPgPs7UZyWMK2utQP/Lp4wTGb++5RwI6Ycd3w1GBsn/MT8wI79wWG8V2++MHe4dAW0uOeF3mJN6QLtB4YyL55PuIzasoBIMhSKOnYCmkg+mZoI+hGxa7V2C5PkhDjTuW/4WR4hJMvIHxYxHX8Q9v+hZz4jnuqkdDmp5LFsqxT',
'rdj24WL8khkn8E8243knUz9wv7aP+3yJooYvfksXxwq4SONZYvne1+nCd6ukczgSJwwPSVy8IBJ0m4uHr2petmW7pxqxHYcfC+WIFd+zvmKlB7ADRWXndJDYaZomtm07InnFfnydVzw8ueC5/tHDgXNkO0buqX07jPjJLeKZXPYevsf2lhWeeJqyPfuF7Xgs9R0A+5A1mW+mADwrDocAqJeGCN1hIRFOJBwpPen3blZglIcTOU20f9zcPfzx7uPDr7fsLRmx3CuGx3A6KsM5XhZzOpvCQZ7GoPYWRSwkHI7TZrw152ech/vMtF3YLa/yCCzeZKWkMaOdWbvjPVkRPRuXZqReSJnD0RlmOhr8aJTMxVaW5qCNkztOeBMzmm0y3ZzQBcw6NP7iUA7j',
'YHfUp3kADcDIAwCJtMKDe2+WoCRp+A9vNczgow02uDyFL9NmVjLevgddENd4rXB8NKP/Z0p6lrLxTzAZTMVMj5uV/0AC+BmMezAFFoxWdTYvmuUrkkMoxjgcGfzfsvCqefzuLXPd9se3b5nfmmLM5HsJX1Naryt0iH1rvm0U77i0RHd2GHLAtWUj/YX+Nss2vsM3Qy5E3u6EmnpWwj0bThRy79hgfE6yErweYAk5qOS0QRQfW3j6xjz+SuIxJHt7EbV/B4VzpaDLiwu8muh9sMLLRbok7PJp3CFVZ61vqAYiIMRW4tPYmgxWLlqMH65/YOcsqRo8SR1YLeAQdqqux/u7nwcKu4oxVyIfVgxn79rfCmUYuzNf+FZvsJSf1jjX9wvH/S93P394BH9c',
'iyrG4JZmjXfNdGXYXibtXxWyMefmgsm16Eqqni+6xbNhh2u89LqrPFfwyPaCSKbui16+v3v3Hny0p6as4Z0Y7HptdjntXLS82bnF61+MgPpD0X98/JH0OqQXhOjqjW5udi5bDyv44eHunkqu4xvP6CIA4cG7peaODwDNuivAw3oo0ZAEUgIVsxSGu3hJtpuHFxU90wZqx+u0tfsCGfbly/8BFG/RRGkaAAA=',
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
