/* ------------------------------------------------------------------ */
/*  Pad menu cursor: an orange ring around one button. The D-pad or    */
/*  left stick moves the ring, A presses the button and B closes the   */
/*  options panel.                                                     */
/* ------------------------------------------------------------------ */

export function createPadNav({ isOptionsOpen, closeOptions }) {
  let navEl = null;
  let navHold = '';
  let navRepeat = 0;

  function shown(el) {
    return Boolean(el) && el.getClientRects().length > 0;
  }

  // The topmost panel that is open.
  function navRoot() {
    const drvEl = document.getElementById('driver');
    if (shown(drvEl)) return drvEl;
    if (isOptionsOpen()) return document.getElementById('options');
    const quitEl = document.getElementById('quit');
    if (shown(quitEl)) return quitEl;
    const pauseEl = document.getElementById('pause');
    if (shown(pauseEl)) return pauseEl;
    const endEl = document.getElementById('end');
    if (shown(endEl)) return endEl;
    if (document.body.classList.contains('menu-open')) return document.getElementById('menu');
    return null;
  }

  function navButtons() {
    const root = navRoot();
    if (!root) return [];
    return [...root.querySelectorAll('button')].filter(
      (b) => !b.disabled && b.getAttribute('aria-disabled') !== 'true' && b.getClientRects().length > 0
    );
  }

  // The start menu moves by rows of the visible buttons on the open screen:
  // the top bar, the art cards, the colour swatches, Back and Next or Start.
  function menuRows() {
    const menu = document.getElementById('menu');
    if (!menu) return [];
    const items = navButtons()
      .map((b) => ({ b, r: b.getBoundingClientRect() }))
      .sort((a, c) => a.r.top - c.r.top);
    const rows = [];
    for (const it of items) {
      const row = rows[rows.length - 1];
      if (row && Math.abs(row[0].r.top - it.r.top) <= 14) row.push(it);
      else rows.push([it]);
    }
    return rows.map((row) => row.sort((a, c) => a.r.left - c.r.left).map((it) => it.b));
  }

  function markNav(el) {
    if (navEl === el) return;
    if (navEl) navEl.classList.remove('pad-focus');
    navEl = el;
    if (navEl) navEl.classList.add('pad-focus');
  }

  function navMoveMenu(dir) {
    const rows = menuRows();
    let r = -1;
    let c = 0;
    for (let i = 0; i < rows.length; i++) {
      const k = rows[i].indexOf(navEl);
      if (k >= 0) {
        r = i;
        c = k;
        break;
      }
    }
    if (r < 0) {
      // No ring yet: start on the chosen mode.
      r = 0;
      c = 0;
      let found = false;
      for (let i = 0; i < rows.length && !found; i++) {
        const k = rows[i].findIndex((b) => b && b.getAttribute('aria-pressed') === 'true');
        if (k >= 0) {
          r = i;
          c = k;
          found = true;
        }
      }
    }
    const row = rows[r];
    if (dir === 'left' || dir === 'right') {
      if (row.length > 2) c = (c + (dir === 'left' ? -1 : 1) + row.length) % row.length;
      else if (dir === 'left') c = Math.max(0, c - 1);
      else c = Math.min(row.length - 1, c + 1);
      markNav(row[c]);
      return;
    }
    const r0 = row[c].getBoundingClientRect();
    const cx = r0.left + r0.width / 2;
    const step = dir === 'up' ? -1 : 1;
    for (let i = r + step; i >= 0 && i < rows.length; i += step) {
      let best = rows[i][0];
      let bestD = Infinity;
      for (const b of rows[i]) {
        const br = b.getBoundingClientRect();
        const d = Math.abs(br.left + br.width / 2 - cx);
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      }
      markNav(best);
      return;
    }
    markNav(row[c]);
  }

  // Cards and panels move by direction: pick the nearest button in that
  // direction, with a penalty for drifting off the line.
  function navMove(dir) {
    if (navRoot() === document.getElementById('menu')) {
      navMoveMenu(dir);
      return;
    }
    const list = navButtons();
    if (!list.length) {
      markNav(null);
      return;
    }
    const cur = navEl && list.includes(navEl) ? navEl : list[0];
    const r0 = cur.getBoundingClientRect();
    const cx = r0.left + r0.width / 2;
    const cy = r0.top + r0.height / 2;
    let best = null;
    let bestScore = Infinity;
    for (const b of list) {
      if (b === cur) continue;
      const r = b.getBoundingClientRect();
      const dx = r.left + r.width / 2 - cx;
      const dy = r.top + r.height / 2 - cy;
      let primary;
      let side;
      if (dir === 'left') {
        if (dx > -4) continue;
        primary = -dx;
        side = Math.abs(dy);
      } else if (dir === 'right') {
        if (dx < 4) continue;
        primary = dx;
        side = Math.abs(dy);
      } else if (dir === 'up') {
        if (dy > -4) continue;
        primary = -dy;
        side = Math.abs(dx);
      } else {
        if (dy < 4) continue;
        primary = dy;
        side = Math.abs(dx);
      }
      const score = primary + side * 2.2;
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    }
    markNav(best || cur);
  }

  function navSelect() {
    const list = navButtons();
    const el = navEl && list.includes(navEl) ? navEl : list[0] || null;
    if (!el) return;
    markNav(el);
    el.click();
    // A press can change the panel (Start, Options, Change car). Drop the ring
    // when its button is gone or locked.
    if (!navButtons().includes(el)) markNav(null);
  }

  window.addEventListener(
    'pointerdown',
    () => {
      markNav(null);
    },
    { passive: true }
  );

  return {
    // Move the ring for a direction held on the pad (repeats while held).
    move(dir, raw) {
      if (dir && dir !== navHold) {
        navMove(dir);
        navRepeat = 0.36;
      } else if (dir) {
        navRepeat -= raw;
        if (navRepeat <= 0) {
          navMove(dir);
          navRepeat = 0.13;
        }
      }
      navHold = dir;
      if (navEl && !navButtons().includes(navEl)) markNav(null);
    },
    reset() {
      navHold = '';
      if (navEl) markNav(null);
    },
    select() {
      navSelect();
    },
    back() {
      const drvEl = document.getElementById('driver');
      if (shown(drvEl)) {
        const done = document.getElementById('driver-done');
        if (done) done.click();
        return;
      }
      if (isOptionsOpen()) {
        closeOptions();
        return;
      }
      // B keeps the run on the End this run? card.
      const quitEl = document.getElementById('quit');
      if (shown(quitEl)) {
        const stay = document.getElementById('quit-stay');
        if (stay) stay.click();
        return;
      }
      // B steps back one menu screen while the menu is open.
      if (document.body.classList.contains('menu-open')) {
        const back = document.querySelector('#menu .screen:not([hidden]) [data-back]');
        if (back && back.getClientRects().length > 0) {
          markNav(null);
          back.click();
        }
      }
    },
  };
}
