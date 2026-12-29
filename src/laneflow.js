import { TRACK_LEN, mod, mulberry32 } from './track.js';
import { currentRunMode } from './goal.js';

/* ------------------------------------------------------------------ */
/*  Traffic flow: lane changes, indicators and speed keeping           */
/* ------------------------------------------------------------------ */

// Lanes are in road half-widths: left, centre, right. Each lane keeps a
// slow speed, so slow cars in one lane never bunch up.
export const LANES = [-0.64, 0, 0.64];
export const LANE_SPEEDS = [11.5, 13.2, 10.5]; // road units per second (42 to 53 km/h)

// In Sprint the first car in each lane is faster and passes slow traffic.
const FAST_SLOT = 0;
const SPRINT_BOOST = 5.2; // extra road units per second in Sprint

const SIGNAL_TIME = 0.85; // seconds an indicator blinks before the move
const SIGNAL_EXTRA = 0.25; // random extra blink time
const LANE_SPEED_LAT = 0.34; // sideways speed in road half-widths per second
const BLINK_RATE = 3; // toggles per second; one blink cycle is 0.67 s
const IND_ON = 4.0; // indicator glow while lit
const SIDE_CLEAR = 0.52; // lateral gap (half-widths) that counts as clear

const SAFE_GAP = 9; // centre distance kept to a car ahead
const FOLLOW_LOOK = 56; // how far ahead a car looks for slower traffic
const BRAKE_DECEL = 5; // braking rate for traffic, road units per second squared
const TRAFFIC_ACCEL = 3; // acceleration rate for traffic
const OVERTAKE_LOOK = 44; // Sprint fast cars look this far for a car to pass
const CHANGE_CHANCE = 0.55; // chance a slow car changes lane when it thinks
const THINK_MIN = 4; // seconds between lane-change thoughts for slow cars
const THINK_SPAN = 5;

// Giving way to a fast car (the player, a rival or a fast Sprint car) that
// comes up behind in the same lane: blink early and move over to a clear
// side lane. If neither side lane is clear, ease off and hold the lane.
const YIELD_LOOK = 56; // road units behind a slow car where giving way starts
const YIELD_CLOSE = 2.5; // closing speed, road units per second, that counts as fast
const YIELD_SIGNAL = 0.25; // short blink before a give-way lane change
const YIELD_SIGNAL_EXTRA = 0.1;
const YIELD_MOVE = 1.4; // sideways speed factor while moving over for a fast car
const YIELD_SLOW = 0.86; // cruise factor while boxed in with a fast car close behind
const YIELD_SLOW_LOOK = 26; // a fast car within this distance makes a boxed-in car ease off
const YIELD_WAIT = 0.8; // seconds before a boxed-in car checks for a gap again

// True when a car covers a lateral position: where it is now, or the lane
// it has committed to while it moves over.
function covers(o, lat) {
  return Math.abs(o.lane - lat) < SIDE_CLEAR || Math.abs(LANES[o.laneIdx] - lat) < SIDE_CLEAR;
}

export function createLaneFlow(cars) {
  let time = 0;
  let appliedMode = '';
  let needMode = true;

  function cruiseFor(t, laneIdx) {
    return LANE_SPEEDS[laneIdx] + (t.fast ? SPRINT_BOOST : 0);
  }

  // Distance to the nearest car ahead in a lateral corridor, or Infinity.
  function clearance(t, lat) {
    let near = Infinity;
    for (const o of cars) {
      if (o === t || !covers(o, lat)) continue;
      const dd = mod(o.s - t.s, TRACK_LEN);
      if (dd > 0 && dd < near) near = dd;
    }
    return near;
  }

  // True when the car can move into a lane without cutting off or hitting
  // a car that is there now or is moving into it.
  function canMove(t, targetIdx, fast = []) {
    const lat = LANES[targetIdx];
    const next = cruiseFor(t, targetIdx);
    const hi = Math.max(t.speed, next);
    const lo = Math.min(t.speed, next);
    for (const o of cars) {
      if (o === t || !covers(o, lat)) continue;
      const dd = mod(o.s - t.s, TRACK_LEN);
      if (dd <= TRACK_LEN / 2) {
        if (dd < 14 + Math.max(0, hi - o.speed) * 2.2) return false;
      } else {
        const back = TRACK_LEN - dd;
        if (back < 14 + Math.max(0, o.speed - lo) * 2.4) return false;
      }
    }
    // Do not move into the path of a fast car closing from behind, or into
    // the lane a fast car is already moving toward.
    for (const f of fast) {
      if (f === t) continue;
      const head = f.target === undefined ? f.lane : f.target;
      if (Math.abs(f.lane - lat) >= SIDE_CLEAR && Math.abs(head - lat) >= 0.36) continue;
      const back = mod(t.s - f.s, TRACK_LEN);
      if (back < 10 + Math.max(0, f.speed - next) * 1.8) return false;
    }
    return true;
  }

  function beginSignal(t, targetIdx, quick = false) {
    t.phase = 1;
    t.wantIdx = targetIdx;
    t.signal = targetIdx > t.laneIdx ? 1 : -1;
    t.signalT = quick ? YIELD_SIGNAL + t.rng() * YIELD_SIGNAL_EXTRA : SIGNAL_TIME + t.rng() * SIGNAL_EXTRA;
    t.blinkOff = t.rng();
    t.yieldMove = quick;
  }

  function cancelSignal(t) {
    t.phase = 0;
    t.signal = 0;
    t.wantIdx = t.laneIdx;
    t.yieldMove = false;
  }

  // Side lanes next to the one the car has committed to.
  function sideLanes(t) {
    const opts = [];
    if (t.laneIdx > 0) opts.push(t.laneIdx - 1);
    if (t.laneIdx < LANES.length - 1) opts.push(t.laneIdx + 1);
    return opts;
  }

  // Distance from a fast car up to this car when the fast car is coming up
  // behind in the same lane; Infinity when none is closing in.
  function fastBehind(t, fast) {
    let near = Infinity;
    for (const f of fast) {
      if (f === t) continue;
      const head = f.target === undefined ? f.lane : f.target;
      if (Math.abs(f.lane - t.lane) >= SIDE_CLEAR && Math.abs(head - t.lane) >= 0.36) continue;
      const behind = mod(t.s - f.s, TRACK_LEN);
      if (behind <= 0 || behind > YIELD_LOOK) continue;
      if (f.speed - t.speed < YIELD_CLOSE) continue;
      if (behind < near) near = behind;
    }
    return near;
  }

  // Pick a lane change. Slow cars change lanes now and then. Faster Sprint
  // cars look for a clear lane when slower traffic holds them up.
  function think(t, fast = []) {
    const wait = THINK_MIN + t.rng() * THINK_SPAN;
    if (t.phase !== 0 || t.hitCooldown > 0) return wait;
    const opts = sideLanes(t);
    if (opts.length === 0) return wait;
    if (t.fast) {
      const gap = clearance(t, t.lane);
      if (gap < OVERTAKE_LOOK) {
        let best = -1;
        let bestGap = gap;
        for (const c of opts) {
          if (!canMove(t, c, fast)) continue;
          const cl = clearance(t, LANES[c]);
          if (cl > bestGap + 4) {
            bestGap = cl;
            best = c;
          }
        }
        if (best >= 0 && t.rng() < 0.85) beginSignal(t, best);
        return 1.3 + t.rng() * 1.4;
      }
      if (t.rng() < 0.25) {
        const c = opts[Math.floor(t.rng() * opts.length)];
        if (canMove(t, c, fast)) beginSignal(t, c);
      }
      return 2 + t.rng() * 2.5;
    }
    if (t.rng() < CHANGE_CHANCE) {
      const c = opts[Math.floor(t.rng() * opts.length)];
      if (canMove(t, c, fast)) beginSignal(t, c);
      else if (opts.length > 1 && t.rng() < 0.5) {
        const other = opts[0] === c ? opts[1] : opts[0];
        if (canMove(t, other, fast)) beginSignal(t, other);
      }
    }
    return wait;
  }

  function start() {
    time = 0;
    needMode = true;
    for (const t of cars) {
      t.rng = mulberry32(t.seed);
      t.laneIdx = t.homeIdx;
      t.lane = LANES[t.homeIdx];
      t.laneTarget = t.lane;
      t.laneVel = 0;
      t.phase = 0;
      t.wantIdx = t.homeIdx;
      t.signal = 0;
      t.signalT = 0;
      t.blinkOff = t.rng();
      t.nextThink = 2 + t.rng() * 6;
      t.braking = false;
      t.speed = LANE_SPEEDS[t.homeIdx];
      t.cruise = t.speed;
      t.fast = false;
      t.yieldMove = false;
      t.nextYield = 0;
      t.pressured = false;
      t.easing = false;
      t.indL.emissiveIntensity = 0;
      t.indR.emissiveIntensity = 0;
    }
  }

  start();

  return {
    reset() {
      start();
    },

    advance(dt, fast = null) {
      const mode = currentRunMode();
      if (needMode || mode !== appliedMode) {
        needMode = false;
        appliedMode = mode;
        for (const t of cars) {
          t.fast = mode === 'sprint' && t.slot === FAST_SLOT;
          t.cruise = cruiseFor(t, t.laneIdx);
        }
      }
      time += dt;
      // Fast cars that slow traffic gives way to: the player and the rivals
      // (passed in by the game) plus the fast Sprint traffic cars.
      const fastList = [];
      for (const t of cars) if (t.fast) fastList.push(t);
      if (fast) for (const f of fast) fastList.push(f);

      for (const t of cars) {
        t.hitCooldown = Math.max(0, t.hitCooldown - dt);
        t.easing = false;

        // Abort a lane change that has only been signalled when hit.
        if (t.hitCooldown > 0 && t.phase === 1) cancelSignal(t);

        if (t.phase === 1) {
          t.signalT -= dt;
          if (t.signalT <= 0) {
            if (canMove(t, t.wantIdx)) {
              t.laneIdx = t.wantIdx;
              t.cruise = cruiseFor(t, t.laneIdx);
              t.phase = 2;
            } else {
              cancelSignal(t);
              t.nextThink = Math.max(t.nextThink, time + 1.5);
            }
          }
        } else if (t.phase === 2) {
          const target = LANES[t.laneIdx];
          const before = t.lane;
          const step = LANE_SPEED_LAT * (t.yieldMove ? YIELD_MOVE : 1) * dt;
          const diff = target - t.lane;
          t.lane = Math.abs(diff) <= step ? target : t.lane + Math.sign(diff) * step;
          t.laneTarget = target;
          t.laneVel = dt > 0 ? (t.lane - before) / dt : 0;
          if (t.lane === target) {
            t.phase = 0;
            t.signal = 0;
            t.yieldMove = false;
            t.wantIdx = t.laneIdx;
            t.nextThink = Math.max(t.nextThink, time + 3);
          }
        } else {
          t.laneVel += (0 - t.laneVel) * Math.min(1, dt * 6);
        }

        // Give way to a fast car coming up behind: move over to a clear side
        // lane, or ease off and hold the lane when both side lanes are busy.
        if (t.phase === 0 && !t.fast && t.hitCooldown <= 0) {
          const behind = fastBehind(t, fastList);
          t.pressured = behind < YIELD_LOOK;
          if (t.pressured) {
            let clearLane = -1;
            for (const c of sideLanes(t)) {
              if (canMove(t, c, fastList)) {
                clearLane = c;
                break;
              }
            }
            if (clearLane >= 0) {
              if (time >= t.nextYield) {
                beginSignal(t, clearLane, true);
                t.nextYield = time + YIELD_WAIT;
              }
            } else {
              t.easing = behind < YIELD_SLOW_LOOK;
            }
          }
        }

        if (t.phase === 0 && time >= t.nextThink) {
          t.nextThink = time + think(t, fastList);
        }

        // Blink the indicator on the side the car is moving toward.
        const lit = t.signal !== 0 && Math.floor((time + t.blinkOff) * BLINK_RATE) % 2 === 0;
        t.indL.emissiveIntensity = lit && t.signal < 0 ? IND_ON : 0;
        t.indR.emissiveIntensity = lit && t.signal > 0 ? IND_ON : 0;
      }

      // Speeds and places: follow the nearest car ahead, brake for it, and
      // move on. Fast Sprint cars pass slow traffic, so the gaps change.
      for (const t of cars) {
        let want = t.cruise * (t.easing ? YIELD_SLOW : 1);
        let lead = null;
        let near = Infinity;
        for (const o of cars) {
          if (o === t || !covers(o, t.lane)) continue;
          const dd = mod(o.s - t.s, TRACK_LEN);
          if (dd > 0 && dd < FOLLOW_LOOK && dd < near) {
            near = dd;
            lead = o;
          }
        }
        if (lead) {
          if (near <= SAFE_GAP) want = Math.min(want, Math.max(0, lead.speed - (SAFE_GAP - near) * 1.5));
          else want = Math.min(want, lead.speed + Math.sqrt(2 * BRAKE_DECEL * (near - SAFE_GAP)));
        }
        if (want < t.speed) t.speed = Math.max(want, t.speed - BRAKE_DECEL * dt);
        else t.speed = Math.min(want, t.speed + TRAFFIC_ACCEL * dt);
        if (lead && near < 5.5) t.speed = Math.min(t.speed, lead.speed);
        t.braking = want < t.cruise - 0.4 || want < t.speed - 0.2;
        t.s = mod(t.s + t.speed * dt, TRACK_LEN);
        t.laneTarget = LANES[t.laneIdx];
      }
    },
  };
}
