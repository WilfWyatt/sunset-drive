// Runs once from the patch workflow, then removes itself.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const DATA = [
'H4sIAAAAAAACA6VYa3PbuBX9K4h2OpYciaGeluR6O1nHybrTbLax635IPR2QBCXUFMkQoGRv1v+95wJ8yt5Eab9IIHBxcd/3AF86sdh1ll8e+51NEmDQUZn/SiV5HDj/UZ3lpy+dSMaisxy7w34nEFFn6fY7as07y07Axws+FmIqZl6n35Ex0XcYe/WKXcQr7GJK80wzL5Ip261FzDjL8ph5AotqiS+1TrBuqETG/IzHd0zGTK8zIcDRsErzSAnVx6SgFcGE5e1z7a+FYjup12AVJTuWia3DrmuSdb5hmt8JVfJKtjiGa/buw4sXDrvULAdrw1TxjWAbrkiOFZdxn6mEvc+1YDwO2BXZg0ViKyLG0zR6cAzHMI99LZOYyVUsadDtsS9mhTEZsu4L',
'X9+z339nG/AJehBP51l8WhD4Saw0iyH2GQOd4+dZJmJ9LSHIS+Y67rBNKbYgtIrdJNIXXTs+51m31yPSghpqXjUNurTmZFmSr9aFNWnKfHLmQb9BypVioYywyWkdal1SCJgJrsUH5cso4jrBsZWAROXoh1SA9Eh9znkmjtqLYSY+5yL2Hxwl9A2PcvHaqNqdTfpkhF5bWS9tHfqTBM/grRGwPtZLqzNJC1LiqLFWH7ml80A2ct3G+t+r+aEzah/vr1rHv0NANLRdORQh+4rAYy5ypKVMmGSsGwnNJPi5p/j7Mxvj7+XLOlDKM7ULGgqHlyA7RgAMqwD45pna7T2lFfdpEiOiJI8+8k16nbR3jmibjbTR9+8uz7UMFhWDx5bXoVksfN310l419lf1',
'2CbcXhyZctBtxUQxn6RdayDXGc/3Yv76SWWoCwzqAiIeeZ9JCn7KaBhSRxh73L9jQbKL23GfmWz7etRTtSniD6Md34rmyh8GPNY8rkSfVaqMes9v/KoLCjaIlBG5smQ2/T+ZDZ3htOY230vL6JC0jOq0RFFuZWWUftUufq739WkYp7X5W+pYVmNn8qxp/gdWQ2f2nF2iZh0B8ee2wbKvFZLsm4XkSXwclpzDGQSm6MzkpuYz+V427vw5NrPvFqetznzSitCyFESNEpH9cYmgLVWBeC59WlViPivWqCx1bh/7JZqZjCaHohlWdfc+ONz2DUDyAQi0KRstkDScH8aVerSpTFqmiorULmZAGGjZhEUMc4ddcH9t8BKtW5QSi3vNYGoLkgSLpNJUuGyw',
'XV/+eoVw+2Q0PvqVerofJUhrnTCd8TCUvulIseDZYCOxnCYy1so56hdbMoHJcwYazVMLth4E83KtAXLAxV/zeCWskABMGWdbKXbV/p+TCFhpLUNNLN58vHx7TbtUJANRADhqhquEZlcZUCE38VPuNxpfpRmEwlHCvzPyAY8RDAsCxcao29AVI1KJpIgS/66Wn1QuNZUGbiIQQJpxFH72kOTARMnGS/osT2n+X7nrBifTisFrajUKVhfISdXYYHqGnyhMbvDLktAuqlSIoNpOPegNl9EDkw1USS4kswM9Zg/kPJ0E/KHa9JbAWZDJLfAqV0gTqxQlDOTwkyywHYs+JSqN2jNXHkNWdg6FMoNSjaGsYxlBU/pDeCGoMiX2XH2hfPKUwYtEzFnKAzJM',
'yoGMLVy3W25P9zJo7BahPixDnY/C0dz3psGJAe9VAhXwRlLvCBI/36BSFPXwIhL01T1SKY+PilwFpeNHcOUvZD10ET8YYK5oIl5y7wCCizjoRtwTEeyUozqBANub8s0OTXAKSWy/DO5x2Huu104YJWj0ZgjkESQb4Ppjk15OBIyh1+2jZqPDawkpp5HF50msoTlOJLafivP/1DzktixrxeJLANVTW4I+Xrx+8/7C2QTNC9po3yFjb+S5fDycLNyTWooBOz42Dl8eH+PqJdLqMkARG+ZRNFDwDnIVrsmrROOZxU0mVGjGhGyjSiXwSXUbGw9Gg+GArlmsKpVmfwnJKBzqigcXeiJTTsuB0319RospUns69Pl4T5/zuhiRVqmtY/3nC1kfd1EZWQVk',
'vDIVCmJDDU/oHSmOMkcAbZ0kgRE6hPJmzt4uVyarEblGaFsIEK/aFsOmDsOTxb4S3ngScu654WjSCI2vssXFHNLYBO6TJ+gjomVTlWrdTZmp+gTlLruMbUUy5ZedGx7W63VXCUzJsvxPqW7WNaWP+tGgtDRU/epTqOicWmnJyakEoEb5uxOpNvIkIM2MDm3/jtwDWzA5+GNhFhFUTtalyRSQtxXP2ACSGCFAaqzXNZ5j3gMLRMjzSPeM2czNX+qnJmvJOJ0fLmPzzYMEfP55wyZB8Vrx9FWkX7b2ONGVof01unhMnndqCEI3GISv2kMgB77SEGSDbLY2n79+f/Hx9b9vLi/+aQDEkTHZUZ8dUQrQPzLg6PaU7lll1jTCDjetZsbAoFXCtJLhSYFy',
'xdCfcDEcLeaNhLYyvbl4+/off7smeb7AkPxOLME2olMyVIsInzrL8bVDI0GEvQOcKKe2SYQus2RAnSn3MTiKk2zDI2iyyZX0SzrzcVMQ44LQp8wQGejhF0HkkQj1z3BZdbaJPlYYiD22+sDUPbwP2AeipuEdGftRjizpUkAHDp3U6zFlBrBCPdtuPsN9q85O5pNpOHWHIz7fP/SvVx9+AUQGwlrJ8KFbWVY5ZlDbVjl2tGdf5TQ+a0NDSDMq7a0c+q+srRwz2DN4MXtT7CxMD0lo0DS9cspxaf/CKI+9Oh02BCRbqTCbPwm4YDEaTWf+fOJOw/2AM/a9sba2DgllHFyiR913u9seO/uRbR0ZsLOzM1blnnES9WkCEfRhUUTN68cz5rK/NCYQaG3/',
'zUugMiqlXIwX8+mJP+Re6NZSVo+NVI6JlXlsbHJaHIhDMKqZ4e5JvGRwXz5J1WrQLO5R1hoF8gFGaX5bjFKLdFo+tZYVuy7MTyut2do0ZWn6T4UMtzB4cQIMeFWQdss95rRH+wxkr1S7AnZvi0ZBoHbvGsM1qi9HKHkCEtnLTCgzevUztxsSq6lPq4KNDn4Et0/o9cPwaSNUgascX7VidbE48OYIHAroRLv2b4z1e9eabk1PscDxK/D5ocZjjgXWhdvTRBlRl2hMEdeyfM76bSApB5aseI7c8PvBTgZ6vWQbGXfHE3/dZ/P5tnyu2/AMjWyAazi2uOm9ncW9IoDLlmyW3rPhpJz2cL0R2SDjgczRRhaLRbXC/buVARcQaOXx7sjts+GszybzPtXq',
'aXFcCCA9UPI3FBRcGjZpdzhM70HpTLY7/E3T+ybhTsjVGpY6KV+CyZCDdTE7dMZTO034CsXohzAMT8S8uJfAkAP4BrZDEjMcw6DHc8LNm4H51OBLsUn1Q2H2QKo04g9LNPxYVNsQK4+P/wWzj3DVnBkAAA==',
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
