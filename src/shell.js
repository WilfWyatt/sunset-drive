import './shell.css';
import { CAR_TYPES, CAR_COLORS } from './car.js';
import { COURSES } from './track.js';
import {
  garageRecords, carMedals, carNeeds, colorNeeds, MEDALS_PER_CAR,
} from './medals.js';
import { DAILY_KEY, dayKey, dayName, dailyWeek, readDailyLog } from './daily.js';
import { XP_MEDAL, XP_GATE, XP_SCORE_STEP, XP_DIST_STEP, XP_RACE } from './carxp.js';
import {
  readCup, cupTotal, cupDone, roundInfo, restartCup,
  CUP_COUNT, CUP_ROUNDS, CUP_GOLD, CUP_SILVER, TROPHY_NAMES,
} from './cup.js';

/* ------------------------------------------------------------------ */
/*  Driver level, badges, driver card and end-card progress            */
/* ------------------------------------------------------------------ */

// XP and the level curve. Level 1 starts at 0 XP, and each next level
// needs 60 XP more than the one before it. Everything is worked out from
// the saved bests and medals, so the backup code keeps it all.
export const RANKS = [
  'Rookie',
  'Cruiser',
  'Road Runner',
  'Street Racer',
  'Dusk Rider',
  'Sunset Ace',
  'Highway Star',
  'Road Legend',
  'Sunset Legend',
];
const LEVEL_XP = [0];
for (let n = 1; n < RANKS.length; n++) LEVEL_XP.push(LEVEL_XP[n - 1] + 100 + (n - 1) * 60);

const BADGES = [
  { id: 'first', name: 'First Drive', note: 'Set a first best', test: (s) => s.anyBest },
  { id: 'gate', name: 'Gate Runner', note: 'Reach 8 gates in Sprint', test: (s) => s.bestGates >= 8 },
  { id: 'score', name: 'Score Hunter', note: 'Score 750 in Score run', test: (s) => s.bestScore >= 750 },
  { id: 'podium', name: 'Podium', note: 'Finish top 3 in GT Race', test: (s) => s.bestPlace > 0 && s.bestPlace <= 3 },
  { id: 'champion', name: 'Champion', note: 'Win a GT Race', test: (s) => s.bestPlace === 1 },
  { id: 'desert', name: 'Desert Explorer', note: 'Set a best on Desert Dusk', test: (s) => s.desertBest },
  { id: 'forest', name: 'Forest Ranger', note: 'Set a best on Forest Road', test: (s) => s.forestBest },
  { id: 'tundra', name: 'Tundra Trekker', note: 'Set a best on Frozen Tundra', test: (s) => s.tundraBest },
  { id: 'autumn', name: 'Autumn Explorer', note: 'Set a best on Autumn Valley', test: (s) => s.autumnBest },
  { id: 'garage', name: 'Full Garage', note: 'Open all four cars', test: (s) => s.carsOpen >= CAR_TYPES.length },
  { id: 'medals', name: 'Medal Collector', note: 'Win 20 medals in total', test: (s) => s.medals >= 20 },
  { id: 'cup', name: 'Cup Champion', note: 'Win a Gold trophy in the Sunset Cup', test: (s) => s.cupTrophy >= 3 },
];

const WHOLE = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

function levelInfo(xp) {
  let i = 0;
  while (i < LEVEL_XP.length - 1 && xp >= LEVEL_XP[i + 1]) i++;
  const level = i + 1;
  const maxed = i >= LEVEL_XP.length - 1;
  const base = LEVEL_XP[i];
  const span = maxed ? 1 : LEVEL_XP[i + 1] - base;
  const into = maxed ? 1 : xp - base;
  return {
    level,
    rank: RANKS[i],
    maxed,
    pct: maxed ? 100 : Math.round((into / span) * 100),
    toNext: maxed ? 0 : LEVEL_XP[i + 1] - xp,
  };
}

function readDaily() {
  try {
    const saved = JSON.parse(localStorage.getItem(DAILY_KEY) || 'null');
    if (saved && saved.day === dayKey()) {
      return { score: WHOLE(saved.score), dist: WHOLE(saved.dist) };
    }
  } catch {
    /* Storage is blocked, or it holds junk. No daily best. */
  }
  return { score: 0, dist: 0 };
}

// Read all saved bests and work out the driver level, stats and badges.
export function readDriverProgress() {
  const garage = garageRecords();
  const daily = readDaily();
  const s = {
    xp: 0,
    medals: 0,
    bestScore: 0,
    bestGates: 0,
    bestPlace: 0,
    anyBest: false,
    desertBest: false,
    forestBest: false,
    tundraBest: false,
    autumnBest: false,
  };
  const carMedalTotals = {};
  for (const t of CAR_TYPES) {
    let carTotal = 0;
    for (const c of COURSES) {
      const r = (garage[t.id] && garage[t.id][c.id]) || {};
      const score = WHOLE(r.score);
      const dist = WHOLE(r.dist);
      const gates = WHOLE(r.gates);
      const sdist = WHOLE(r.sdist);
      const place = Math.min(4, WHOLE(r.rplace));
      const m = carMedals(t.id, r);
      carTotal += m;
      s.medals += m;
      s.xp += m * XP_MEDAL;
      s.xp += Math.floor(score / XP_SCORE_STEP);
      s.xp += gates * XP_GATE;
      s.xp += Math.floor((dist + sdist) / XP_DIST_STEP);
      s.xp += XP_RACE[place] || 0;
      if (score > s.bestScore) s.bestScore = score;
      if (gates > s.bestGates) s.bestGates = gates;
      if (place > 0 && (s.bestPlace === 0 || place < s.bestPlace)) s.bestPlace = place;
      const hasBest = score > 0 || gates > 0 || dist >= 100 || sdist >= 100 || place > 0;
      if (hasBest) s.anyBest = true;
      if (c.id === 'desert' && hasBest) s.desertBest = true;
      if (c.id === 'forest' && hasBest) s.forestBest = true;
      if (c.id === 'tundra' && hasBest) s.tundraBest = true;
      if (c.id === 'autumn' && hasBest) s.autumnBest = true;
    }
    carMedalTotals[t.id] = carTotal;
  }
  if (daily.score > 0) {
    s.xp += Math.floor(daily.score / XP_SCORE_STEP);
    s.anyBest = true;
  }
  let carsOpen = 0;
  let colorsOpen = 0;
  for (const t of CAR_TYPES) {
    if (s.medals >= carNeeds(t.id)) carsOpen++;
    for (let i = 0; i < CAR_COLORS.length; i++) {
      if (carMedalTotals[t.id] >= colorNeeds(i)) colorsOpen++;
    }
  }
  s.carsOpen = carsOpen;
  const cup = readCup();
  s.cupTrophy = cup.trophy;
  const badges = BADGES.map((b) => ({ id: b.id, name: b.name, note: b.note, won: Boolean(b.test(s)) }));
  const info = levelInfo(s.xp);
  const dailyLog = readDailyLog();
  return {
    xp: s.xp,
    level: info.level,
    rank: info.rank,
    pct: info.pct,
    toNext: info.toNext,
    maxed: info.maxed,
    medals: s.medals,
    maxMedals: MEDALS_PER_CAR * CAR_TYPES.length * COURSES.length,
    carsOpen,
    colorsOpen,
    maxColors: CAR_COLORS.length * CAR_TYPES.length,
    badges,
    badgeCount: badges.filter((b) => b.won).length,
    dailyScore: daily.score,
    dailyStreak: dailyLog.streak,
    dailyBestStreak: dailyLog.best,
    dailyPlayed: dailyLog.playedToday,
    dailyWeek: dailyWeek(dayKey(), dailyLog.days),
    cupRound: cup.round,
    cupDone: cupDone(cup),
    cupTotal: cupTotal(cup),
    cupPts: cup.pts,
    cupBest: cup.best,
    cupTrophy: cup.trophy,
  };
}

// Wire the driver chip in the start menu, the driver card panel and the
// progression block on the end card. Returns { refresh, close } so the menu
// can repaint it and close the panel when a run starts.
export function setupShell({ onCupReset } = {}) {
  const chip = document.getElementById('driver-chip');
  const lvEl = document.getElementById('menu-level');
  const rankEl = document.getElementById('menu-rank');
  const menuFill = document.getElementById('menu-xp-fill');
  const panel = document.getElementById('driver');
  const panelLevel = document.getElementById('driver-level');
  const panelTitle = document.getElementById('driver-title');
  const panelXp = document.getElementById('driver-xp');
  const panelFill = document.getElementById('driver-fill');
  const panelNext = document.getElementById('driver-next');
  const panelMedals = document.getElementById('driver-medals');
  const panelCars = document.getElementById('driver-cars');
  const panelColors = document.getElementById('driver-colours');
  const panelBadgeCount = document.getElementById('driver-badge-count');
  const panelBadges = document.getElementById('driver-badges');
  const panelStreak = document.getElementById('driver-streak');
  const panelWeek = document.getElementById('driver-week');
  const panelDailyNote = document.getElementById('driver-daily-note');
  const panelCupState = document.getElementById('driver-cup-state');
  const panelCupRounds = document.getElementById('driver-cup-rounds');
  const panelCupNote = document.getElementById('driver-cup-note');
  const cupRestartBtn = document.getElementById('cup-restart');
  const doneBtn = document.getElementById('driver-done');
  const openBtn = document.getElementById('menu-driver');
  const endEl = document.getElementById('end');
  const endBox = document.getElementById('end-driver');
  const endLevel = document.getElementById('end-level');
  const endRank = document.getElementById('end-rank');
  const endFill = document.getElementById('end-xp-fill');
  const endNote = document.getElementById('end-xp-note');
  const endGain = document.getElementById('end-xp-gain');
  let lastFocus = null;
  let baseline = null; // level and XP at the last menu or end card

  function paintBadges(list) {
    if (!panelBadges) return;
    panelBadges.replaceChildren(
      ...list.map((b) => {
        const item = document.createElement('div');
        item.className = 'badge';
        item.dataset.won = String(b.won);
        item.setAttribute('role', 'img');
        item.setAttribute('aria-label', b.won ? `${b.name} badge, won` : `${b.name} badge, locked: ${b.note}`);
        item.title = b.won ? `${b.name} · won` : `${b.name} · ${b.note}`;
        const star = document.createElement('span');
        star.className = 'badge-star';
        star.setAttribute('aria-hidden', 'true');
        star.textContent = b.won ? '★' : '☆';
        const text = document.createElement('span');
        text.className = 'badge-text';
        const name = document.createElement('b');
        name.textContent = b.name;
        const note = document.createElement('small');
        note.textContent = b.note;
        text.append(name, note);
        item.append(star, text);
        return item;
      })
    );
  }

  // Daily streak and week row on the driver card.
  function paintDaily(p) {
    if (panelStreak) {
      panelStreak.textContent = `${p.dailyStreak} ${p.dailyStreak === 1 ? 'day' : 'days'}`;
      panelStreak.dataset.hot = String(p.dailyStreak > 0);
    }
    if (panelWeek) {
      panelWeek.replaceChildren(
        ...p.dailyWeek.map((d) => {
          const cell = document.createElement('div');
          cell.className = 'dweek-day';
          cell.dataset.state = d.played ? (d.goal ? 'goal' : 'done') : 'none';
          cell.dataset.today = String(d.today);
          cell.setAttribute('role', 'img');
          const score = d.played ? String(d.score) : '–';
          const when = `${dayName(d.day)}${d.today ? ' (today)' : ''}`;
          const label = d.played
            ? `${when}: ${d.score} points${d.goal ? ', goal reached' : ''}`
            : `${when}: no Daily run${d.today ? ' yet' : ''}`;
          cell.setAttribute('aria-label', label);
          cell.title = label;
          const name = document.createElement('b');
          name.textContent = d.short;
          name.setAttribute('aria-hidden', 'true');
          const val = document.createElement('span');
          val.textContent = score;
          val.setAttribute('aria-hidden', 'true');
          cell.append(name, val);
          return cell;
        })
      );
    }
    if (panelDailyNote) {
      const best = p.dailyBestStreak;
      let tip = `Play today's Daily to start a streak.`;
      if (p.dailyPlayed) tip = `Today's Daily is done.`;
      else if (p.dailyStreak > 0) tip = `Play today's Daily to keep the streak.`;
      const bestText = best > 0 ? `Best streak: ${best} ${best === 1 ? 'day' : 'days'}` : '';
      panelDailyNote.textContent = bestText ? `${bestText} · ${tip}` : tip;
    }
  }

  // Sunset Cup block on the driver card: the current round or best trophy,
  // the points of each round and a short note.
  const ROUND_SHORT = { sprint: 'Sprint', goal: 'Score', race: 'Race' };

  function paintCup(p) {
    if (panelCupState) {
      const done = p.cupDone;
      panelCupState.textContent = done
        ? TROPHY_NAMES[p.cupTrophy] || TROPHY_NAMES[1]
        : `Round ${p.cupRound + 1} of ${CUP_COUNT}`;
      panelCupState.dataset.trophy = String(done ? p.cupTrophy : 0);
    }
    if (panelCupRounds) {
      panelCupRounds.replaceChildren(
        ...CUP_ROUNDS.map((r, i) => {
          const info = roundInfo(i);
          const played = i < p.cupRound;
          const now = !p.cupDone && i === p.cupRound;
          const cell = document.createElement('div');
          cell.className = 'dcup-round';
          cell.dataset.played = String(played);
          cell.dataset.now = String(now);
          cell.setAttribute('role', 'img');
          const label = played
            ? `Round ${i + 1}, ${info.label}: ${p.cupPts[i]} points`
            : `Round ${i + 1}, ${info.label}: not played yet`;
          cell.setAttribute('aria-label', label);
          cell.title = label;
          const name = document.createElement('b');
          name.textContent = ROUND_SHORT[r.mode] || info.modeName;
          name.setAttribute('aria-hidden', 'true');
          const val = document.createElement('span');
          val.textContent = played ? String(p.cupPts[i]) : '–';
          val.setAttribute('aria-hidden', 'true');
          cell.append(name, val);
          return cell;
        })
      );
    }
    if (panelCupNote) {
      let text;
      if (p.cupDone) {
        const name = TROPHY_NAMES[p.cupTrophy] || TROPHY_NAMES[1];
        text = `Cup complete! ${name} with ${p.cupTotal} points. Best cup: ${p.cupBest} points.`;
      } else if (p.cupRound === 0) {
        text = `Four rounds, each on its own course. Gold trophy at ${CUP_GOLD} points, Silver at ${CUP_SILVER}, Bronze for finishing.`;
      } else {
        const next = roundInfo(p.cupRound);
        text = `Next: round ${p.cupRound + 1}, ${next.label}. ${p.cupTotal} points so far.`;
        if (p.cupTrophy > 0) text += ` Best: ${TROPHY_NAMES[p.cupTrophy]} ${p.cupBest} pts.`;
      }
      panelCupNote.textContent = text;
    }
    if (cupRestartBtn) {
      cupRestartBtn.hidden = p.cupRound === 0;
      cupRestartBtn.setAttribute('aria-label', 'Restart the Sunset Cup from round 1');
    }
  }

  function paint() {
    const p = readDriverProgress();
    if (chip) {
      if (lvEl) lvEl.textContent = `Lv ${p.level}`;
      if (rankEl) rankEl.textContent = p.rank;
      if (menuFill) menuFill.style.width = `${p.pct}%`;
      chip.setAttribute('aria-label', `Driver card: level ${p.level}, ${p.rank}, ${p.xp} XP`);
      chip.title = `Driver level ${p.level} · ${p.rank} · ${p.xp} XP`;
    }
    if (panelLevel) panelLevel.textContent = String(p.level);
    if (panelTitle) panelTitle.textContent = p.rank;
    if (panelXp) panelXp.textContent = p.maxed ? `${p.xp} XP earned · Top rank` : `${p.xp} XP earned`;
    if (panelFill) panelFill.style.width = `${p.pct}%`;
    if (panelNext) panelNext.textContent = p.maxed ? 'Top rank reached' : `${p.toNext} XP to level ${p.level + 1}`;
    if (panelMedals) panelMedals.textContent = `${p.medals}/${p.maxMedals}`;
    if (panelCars) panelCars.textContent = `${p.carsOpen}/${CAR_TYPES.length}`;
    if (panelColors) panelColors.textContent = `${p.colorsOpen}/${p.maxColors}`;
    if (panelBadgeCount) panelBadgeCount.textContent = `${p.badgeCount}/${p.badges.length}`;
    paintBadges(p.badges);
    paintDaily(p);
    paintCup(p);
    return p;
  }

  // End card: show the level and the XP from this run. A new level gets a
  // Level up! tag, and any other gain shows how much XP the run added.
  function updateEnd() {
    if (!endEl || endEl.hidden) return;
    const p = paint();
    if (endBox) endBox.hidden = false;
    if (endLevel) endLevel.textContent = `Lv ${p.level}`;
    if (endRank) endRank.textContent = p.rank;
    if (endFill) endFill.style.width = `${p.pct}%`;
    if (endNote) endNote.textContent = p.maxed ? 'Top rank reached' : `${p.toNext} XP to level ${p.level + 1}`;
    if (endGain) {
      let text = '';
      let levelUp = false;
      if (baseline && p.level > baseline.level) {
        text = 'Level up!';
        levelUp = true;
      } else if (baseline && p.xp > baseline.xp) {
        text = `+${p.xp - baseline.xp} XP`;
      }
      endGain.textContent = text;
      endGain.classList.toggle('levelup', levelUp);
      endGain.hidden = !text;
    }
    baseline = { level: p.level, xp: p.xp };
  }

  function open() {
    if (!panel) return;
    paint();
    lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.hidden = false;
    if (doneBtn) doneBtn.focus({ preventScroll: true });
  }

  function close() {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    const back = lastFocus && lastFocus.isConnected && lastFocus.getClientRects().length > 0 ? lastFocus : chip;
    lastFocus = null;
    if (back && typeof back.focus === 'function') back.focus({ preventScroll: true });
  }

  if (cupRestartBtn) {
    cupRestartBtn.addEventListener('click', () => {
      restartCup();
      refresh();
      if (onCupReset) onCupReset();
    });
  }

  if (chip) chip.addEventListener('click', open);
  if (openBtn) openBtn.addEventListener('click', open);
  if (doneBtn) doneBtn.addEventListener('click', close);
  if (panel) {
    panel.addEventListener('click', (e) => {
      if (e.target === panel) close();
    });
  }

  // Esc closes the driver card. Enter or Escape must not start a run behind
  // it, so catch them before the game key handler.
  window.addEventListener(
    'keydown',
    (e) => {
      if (!panel || panel.hidden) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close();
      } else if (e.code === 'Enter' && !(e.target instanceof Element && e.target.closest('button'))) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    },
    true
  );

  if (endEl && typeof MutationObserver === 'function') {
    new MutationObserver(() => {
      if (!endEl.hidden) updateEnd();
    }).observe(endEl, { attributes: true, attributeFilter: ['hidden'] });
  }

  function refresh() {
    const p = paint();
    if (!endEl || endEl.hidden) baseline = { level: p.level, xp: p.xp };
    return p;
  }

  refresh();
  return { refresh, close, open };
}
