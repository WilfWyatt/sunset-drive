// Runs once from the patch workflow, then removes itself.
import { readFileSync, writeFileSync } from 'node:fs';

const BT = String.fromCharCode(96);
const D = String.fromCharCode(36);
const DQ = String.fromCharCode(34);
const BS = String.fromCharCode(92);

// Backticks, dollar signs, double quotes and backslashes in the patched
// code are kept as placeholder characters here and swapped back, so this
// script has no literal quote or backslash.
function fix(s) {
  return s
    .replaceAll(String.fromCharCode(167), BT)
    .replaceAll(String.fromCharCode(164), D)
    .replaceAll(String.fromCharCode(182), DQ)
    .replaceAll(String.fromCharCode(166), BS);
}

function patch(file, pairs) {
  let text = readFileSync(file, 'utf8');
  for (const [before, after] of pairs) {
    const at = text.indexOf(before);
    if (at < 0) throw new Error('Missing block in ' + file + ': ' + before.slice(0, 70));
    if (text.indexOf(before, at + 1) >= 0) throw new Error('Block is not unique in ' + file + ': ' + before.slice(0, 70));
    text = text.slice(0, at) + after + text.slice(at + before.length);
  }
  writeFileSync(file, text);
}

patch(
  'README.md',
  [
  [fix(`- **Best today:** the game saves your best score and distance for today only. When the date changes, the daily best starts from zero.
- **Result line:** the end card has a **Copy result** button. It copies a short line, like §Sunset Drive Daily · 27 Dec 2026 · 734 pts · 1,203 m§. The card also shows **Best today** and **Best today dist**. On a phone, **Share result** shares the same line and a link.`), fix(`- **Best today:** the game saves your best score and distance for today only. When the date changes, the daily best starts from zero.
- **Streak and week:** the driver card shows your Daily streak and a week row for the last seven days. A finished Daily run adds a day to the streak, and a second run on the same day keeps it. A missed day starts the streak again at 1. The best streak is kept. Each week cell shows that day's score, or a dash for a day with no Daily run, and today has an orange ring.
- **Past results:** the game keeps your last seven Daily results, one per day with your best score and distance for that day. The end card shows the streak after a Daily run, for example **Daily streak: 4 days!** or **Daily streak: 2 days · Best 9**. Reset progress clears the streak and past results.
- **Result line:** the end card has a **Copy result** button. It copies a short line, like §Sunset Drive Daily · 27 Dec 2026 · 734 pts · 1,203 m§. The card also shows **Best today** and **Best today dist**. On a phone, **Share result** shares the same line and a link.`)],
  [fix(`The menu bar shows level, rank and XP. Tap it to open the driver card with your stats, ten badges and a medal total out of 108, such as **Gate Runner** (8 gates in one Sprint), **Forest Ranger** (set a best on Forest Road), **Tundra Trekker** (set a best on Frozen Tundra) and **Champion** (win a GT Race). The end card shows your level and run XP, with a **Level up!** tag at a new rank. Level and badges come from saved bests and medals, so backup codes keep them too.

## Best results

The game saves your best results in your browser (local storage). Score run and Sprint keep bests for every car and course: a score and distance, or a gate count and distance. GT Race keeps a best place and time per course, plus a best place for each car as its race medal. The Daily challenge keeps a best score and distance for today only. Old bests count on Sunset Hills and Desert Dusk. Backup codes from before the two new courses still load; the new courses start empty. The top of the screen shows bests for the current car, mode and course; the **New best!** tag shows on the end card when you beat one.`), fix(`The menu bar shows level, rank and XP. Tap it to open the driver card with your stats, your Daily streak and a week row for the last seven days, ten badges and a medal total out of 108, such as **Gate Runner** (8 gates in one Sprint), **Forest Ranger** (set a best on Forest Road), **Tundra Trekker** (set a best on Frozen Tundra) and **Champion** (win a GT Race). The end card shows your level and run XP, with a **Level up!** tag at a new rank. Level and badges come from saved bests and medals, so backup codes keep them too.

## Best results

The game saves your best results in your browser (local storage). Score run and Sprint keep bests for every car and course: a score and distance, or a gate count and distance. GT Race keeps a best place and time per course, plus a best place for each car as its race medal. The Daily challenge keeps a best score and distance for today only, plus your Daily streak and last seven Daily results for the driver card. Old bests count on Sunset Hills and Desert Dusk. Backup codes from before the two new courses, and from before the Daily streak, still load; the new courses and the Daily history start empty. The top of the screen shows bests for the current car, mode and course; the **New best!** tag shows on the end card when you beat one.`)],
  [fix(`  - **Progress:** **Backup code** shows a code with your bests, medals, unlocks and daily result; **Copy code** copies it and **Load code** restores a pasted code. **Reset progress** asks for a second tap, then clears all of it, ghosts too. Ghosts, options and mute are not in the code; level and badges come from bests and medals. The game reloads after a load or reset.`), fix(`  - **Progress:** **Backup code** shows a code with your bests, medals, unlocks, today's Daily result, Daily streak and last seven Daily results; **Copy code** copies it and **Load code** restores a pasted code. **Reset progress** asks for a second tap, then clears all of it, ghosts and Daily history too. Ghosts, options and mute are not in the code; level and badges come from bests and medals. The game reloads after a load or reset.`)],
  ]
);

patch(
  'index.html',
  [
  [fix(`        </div>
        <div id='end-driver' class='end-driver' hidden>`), fix(`        </div>
        <p id='end-streak' class='end-streak' hidden></p>
        <div id='end-driver' class='end-driver' hidden>`)],
  [fix(`            <p class='opt-text'><b>Reset all progress?</b><small>This removes bests, medals, unlocks, ghosts and daily results on this device. It cannot be undone. The game reloads.</small></p>
            <div class='progress-row'>
              <button type='button' id='reset-yes' class='pill danger'>Reset</button>
              <button type='button' id='reset-no' class='pill'>Cancel</button>
            </div>
          </div>
          <div id='backup-box' class='progress-box' hidden>
            <p class='opt-text'><b>Backup code</b><small>Copy this code to keep your progress safe. Paste a code here and press Load code to restore it. Ghosts and options stay on this device. The game reloads.</small></p>`), fix(`            <p class='opt-text'><b>Reset all progress?</b><small>This removes bests, medals, unlocks, ghosts, daily results and Daily history on this device. It cannot be undone. The game reloads.</small></p>
            <div class='progress-row'>
              <button type='button' id='reset-yes' class='pill danger'>Reset</button>
              <button type='button' id='reset-no' class='pill'>Cancel</button>
            </div>
          </div>
          <div id='backup-box' class='progress-box' hidden>
            <p class='opt-text'><b>Backup code</b><small>Copy this code to keep your progress safe. It also holds your Daily streak and last seven Daily results. Paste a code here and press Load code to restore it. Ghosts and options stay on this device. The game reloads.</small></p>`)],
  [fix(`        <p class='driver-how'>Earn XP from medals, best scores, Sprint gates, race places, distance and today's Daily best.</p>
        <div class='driver-badges-head'><span class='opt-head'>Badges</span><b id='driver-badge-count'>0/10</b></div>`), fix(`        <p class='driver-how'>Earn XP from medals, best scores, Sprint gates, race places, distance and today's Daily best.</p>
        <div class='driver-daily'>
          <div class='driver-daily-head'>
            <span class='opt-head' id='driver-streak-label'>Daily streak</span>
            <b id='driver-streak'>0 days</b>
          </div>
          <div class='driver-week' id='driver-week' role='group' aria-labelledby='driver-streak-label'></div>
          <p class='driver-daily-note' id='driver-daily-note'>Play today's Daily to start a streak.</p>
        </div>
        <div class='driver-badges-head'><span class='opt-head'>Badges</span><b id='driver-badge-count'>0/10</b></div>`)],
  ]
);

patch(
  'src/goal.js',
  [
  [fix(`import { DAILY_KEY, dayKey, dayName } from './daily.js';`), fix(`import { DAILY_KEY, dayKey, dayName, recordDailyRun } from './daily.js';`)],
  [fix(`  const endMedalEl = document.getElementById('end-medal');
`), fix(`  const endMedalEl = document.getElementById('end-medal');
  const endStreakEl = document.getElementById('end-streak');
`)],
  [fix(`      if (endMedalEl) endMedalEl.hidden = true;
      lastTime = '';`), fix(`      if (endMedalEl) endMedalEl.hidden = true;
      if (endStreakEl) endStreakEl.hidden = true;
      lastTime = '';`)],
  [fix(`      let newBest;
`), fix(`      let newBest;
      if (endStreakEl) endStreakEl.hidden = true;
`)],
  [fix(`        if (endMedalEl) endMedalEl.hidden = true;
      } else if (sprint) {`), fix(`        if (endMedalEl) endMedalEl.hidden = true;
        // Keep the day's result in the streak and the week row.
        const log = recordDailyRun(dailyToday, dailyBest.score, dailyBest.dist, reached);
        if (endStreakEl) {
          const word = log.streak === 1 ? 'day' : 'days';
          let line = §Daily streak: ¤{log.streak} ¤{word}¤{log.state === 'extended' ? '!' : ''}§;
          if (log.best > log.streak) line += § · Best ¤{log.best}§;
          endStreakEl.textContent = line;
          endStreakEl.hidden = false;
        }
      } else if (sprint) {`)],
  ]
);
