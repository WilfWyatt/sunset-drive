import './pwa.css';

/* ------------------------------------------------------------------ */
/*  Phone install, offline play and share sheet                        */
/* ------------------------------------------------------------------ */

const installBtn = document.getElementById('install-btn');
const shareResultBtn = document.getElementById('share-result');
const copyResultBtn = document.getElementById('copy-result');
const snapBtn = document.getElementById('snap-btn');

// Register the service worker in the built site so the game loads offline.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* Offline play is not available. The game still runs. */
    });
  });
}

/* Install prompt: Android Chrome and desktop Chrome or Edge. */
let installEvent = null;

function standalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function refreshInstall() {
  if (!installBtn) return;
  installBtn.hidden = !installEvent || standalone();
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
  refreshInstall();
});

window.addEventListener('appinstalled', () => {
  installEvent = null;
  refreshInstall();
});

if (installBtn) {
  installBtn.addEventListener('click', async () => {
    if (!installEvent) return;
    const prompt = installEvent;
    installEvent = null;
    refreshInstall();
    if (typeof prompt.prompt === 'function') prompt.prompt();
    try {
      await prompt.userChoice;
    } catch {
      /* The prompt closed without an answer. */
    }
    refreshInstall();
  });
  refreshInstall();
}

/* Daily result share sheet. */
function textShareOk() {
  return typeof navigator.share === 'function';
}

let shareResultTimer = 0;

function setShareResultLabel(text) {
  if (!shareResultBtn) return;
  shareResultBtn.textContent = text;
  clearTimeout(shareResultTimer);
  if (text !== 'Share result') {
    shareResultTimer = setTimeout(() => {
      shareResultBtn.textContent = 'Share result';
    }, 1600);
  }
}

function refreshShareResult() {
  if (!shareResultBtn || !copyResultBtn) return;
  const daily = !copyResultBtn.hidden && Boolean(copyResultBtn.dataset.line);
  shareResultBtn.hidden = !textShareOk() || !daily;
}

if (shareResultBtn && copyResultBtn) {
  new MutationObserver(refreshShareResult).observe(copyResultBtn, {
    attributes: true,
    attributeFilter: ['hidden', 'data-line'],
  });
  shareResultBtn.addEventListener('click', async () => {
    const text = copyResultBtn.dataset.line || '';
    if (!text || !textShareOk()) return;
    try {
      await navigator.share({ title: 'Sunset Drive Daily', text, url: location.href });
      setShareResultLabel('Shared!');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      setShareResultLabel('Share failed');
    }
  });
  refreshShareResult();
}

/* Postcard share sheet. The postcard button shares a PNG where the browser
   supports file sharing, and downloads the PNG otherwise. */
function fileShareOk(file) {
  return Boolean(
    file &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
  );
}

const probeFile = (() => {
  try {
    return new File([''], 'postcard.png', { type: 'image/png' });
  } catch {
    return null;
  }
})();

function updateSnapLabel() {
  if (!snapBtn || !fileShareOk(probeFile)) return;
  snapBtn.setAttribute('aria-label', 'Share postcard');
  snapBtn.title = 'Share postcard (P)';
}

if (typeof URL.createObjectURL === 'function' && typeof HTMLAnchorElement !== 'undefined') {
  let postcardBlob = null;
  let postcardUrl = '';
  const makeUrl = URL.createObjectURL;
  URL.createObjectURL = function (obj) {
    const png = obj instanceof Blob && obj.type === 'image/png';
    if (png) postcardBlob = obj;
    const out = makeUrl.call(URL, obj);
    if (png) postcardUrl = out;
    return out;
  };
  const clickLink = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download === 'sunset-drive-postcard.png' && this.href && this.href === postcardUrl && postcardBlob) {
      const blob = postcardBlob;
      const url = postcardUrl;
      postcardBlob = null;
      postcardUrl = '';
      const file = new File([blob], 'sunset-drive-postcard.png', { type: 'image/png' });
      if (fileShareOk(file)) {
        navigator
          .share({ files: [file], title: 'Sunset Drive', text: 'My Sunset Drive postcard' })
          .catch((err) => {
            if (err && err.name === 'AbortError') return;
            const a = document.createElement('a');
            a.href = url;
            a.download = 'sunset-drive-postcard.png';
            document.body.appendChild(a);
            clickLink.call(a);
            a.remove();
          });
        return;
      }
    }
    return clickLink.apply(this, arguments);
  };
  updateSnapLabel();
}
