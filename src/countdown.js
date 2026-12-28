import { playMenuSound } from './sound.js';

/* ------------------------------------------------------------------ */
/*  Race start countdown: 3, 2, 1, GO!!                                */
/* ------------------------------------------------------------------ */

// The countdown runs for every race start. It puts the run on hold with the
// pause button while it counts, so the clock, rivals and traffic stay still
// until GO!!. The pause card is hidden while the countdown shows.
const STEPS = [
  { text: '3', dur: 650, sound: 'count' },
  { text: '2', dur: 650, sound: 'count' },
  { text: '1', dur: 650, sound: 'count' },
  { text: 'GO!!', dur: 650, sound: 'go' },
];

export function initCountdown() {
  const body = document.body;
  const menuEl = document.getElementById('menu');
  const pauseEl = document.getElementById('pause');
  const endEl = document.getElementById('end');
  if (!menuEl || !pauseEl || !endEl) return;

  const box = document.createElement('div');
  box.id = 'countdown';
  box.setAttribute('role', 'status');
  box.setAttribute('aria-live', 'assertive');
  box.setAttribute('aria-atomic', 'true');
  const label = document.createElement('span');
  label.className = 'cd-label';
  label.textContent = 'Get ready';
  const num = document.createElement('span');
  num.className = 'cd-num';
  box.append(label, num);
  body.appendChild(box);

  let active = false;
  let token = 0;
  let ignorePause = false;
  let restartPulse = false;
  let restartTimer = 0;

  let prevMenuOpen = body.classList.contains('menu-open');
  let prevRunOver = body.classList.contains('run-over');
  let prevPauseHidden = pauseEl.hidden;

  // Put the run on hold through the pause control. The run stops moving,
  // the clock holds and the pause card stays hidden under the countdown.
  function holdRun() {
    if (!pauseEl.hidden) return;
    const btn = document.getElementById('pause-btn');
    if (btn) btn.click();
  }

  function finish() {
    if (!active) return;
    active = false;
    body.classList.remove('counting');
    box.removeAttribute('data-step');
    num.textContent = '';
    label.textContent = 'Get ready';
    ignorePause = true;
    if (!pauseEl.hidden) {
      const btn = document.getElementById('resume');
      if (btn) btn.click();
    }
    setTimeout(() => {
      ignorePause = false;
    }, 80);
  }

  function step(i, id) {
    if (!active || id !== token) return;
    const s = STEPS[i];
    label.textContent = s.sound === 'go' ? '' : 'Get ready';
    num.textContent = s.text;
    box.dataset.step = s.sound === 'go' ? 'go' : 'num';
    num.style.animation = 'none';
    void num.offsetWidth;
    num.style.animation = '';
    playMenuSound(s.sound);
    if (i + 1 < STEPS.length) setTimeout(() => step(i + 1, id), s.dur);
    else setTimeout(finish, s.dur);
  }

  function start() {
    if (active) return;
    if (body.classList.contains('menu-open')) return;
    if (body.classList.contains('run-over') || !endEl.hidden) return;
    active = true;
    const id = ++token;
    body.classList.add('counting');
    holdRun();
    step(0, id);
  }

  // Restart run on the pause card starts a fresh run, so it gets a countdown.
  // A click on Resume is a resume and gets none.
  const restartBtn = document.getElementById('restart');
  if (restartBtn) {
    restartBtn.addEventListener(
      'click',
      () => {
        restartPulse = true;
        clearTimeout(restartTimer);
        restartTimer = setTimeout(() => {
          restartPulse = false;
        }, 140);
      },
      true
    );
  }

  // Escape pauses or resumes a run in the game. Hold it back while counting.
  const stopEsc = (e) => {
    if (!active || e.code !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  window.addEventListener('keydown', stopEsc, true);
  window.addEventListener('keyup', stopEsc, true);

  const obs = new MutationObserver(() => {
    const menuOpen = body.classList.contains('menu-open');
    const runOver = body.classList.contains('run-over');
    const pauseHidden = pauseEl.hidden;

    if (active) {
      // A gamepad Start can resume the held run during the countdown.
      // Put the run straight back on hold.
      if (!ignorePause && pauseHidden) holdRun();
    } else {
      let started = false;
      if (prevMenuOpen && !menuOpen) started = true;
      else if (prevRunOver && !runOver) started = true;
      else if (!prevPauseHidden && pauseHidden && restartPulse && !menuOpen && endEl.hidden) started = true;
      if (started) start();
    }

    prevMenuOpen = menuOpen;
    prevRunOver = runOver;
    prevPauseHidden = pauseHidden;
  });
  obs.observe(body, { attributes: true, attributeFilter: ['class'] });
  obs.observe(menuEl, { attributes: true, attributeFilter: ['class'] });
  obs.observe(pauseEl, { attributes: true, attributeFilter: ['hidden'] });
  obs.observe(endEl, { attributes: true, attributeFilter: ['hidden'] });
}
