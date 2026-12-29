import { TRACK_LEN, ROAD_HALF, ROAD_Y, VISIBLE, mod, clamp, curveAt, elevationAt, sampleX } from './track.js';
import { buildCar, CAR_COLORS, carHandling } from './car.js';
import { RACE_DIST } from './goal.js';
import { settings } from './settings.js';

/* ------------------------------------------------------------------ */
/*  GT Race rivals                                                     */
/* ------------------------------------------------------------------ */

// Three computer rivals start ahead of the player on the grid. Each one
// drives a real car body with its own pace, brakes for bends, weaves around
// traffic and moves over for the player when it catches up from behind.

const LANES = [-0.64, 0, 0.64];
const GRID = [
  { name: 'Blaze', type: 'gt', color: 1, pace: 0.885, startDist: 10, lane: -0.64 },
  { name: 'Nova', type: 'coupe', color: 3, pace: 0.87, startDist: 10, lane: 0.64 },
  { name: 'Tank', type: 'muscle', color: 4, pace: 0.86, startDist: 20, lane: 0 },
];

// Rival pace option: Easy, Normal and Fast scale every rival's top speed.
// Normal sits just under 1 so a clean two-lap drive can beat Blaze.
const PACE_SCALE = { easy: 0.92, normal: 0.985, fast: 1.12 };

const LOOK = 26; // base look-ahead in front of the rival for traffic and other cars
const PLAN_MAX = 88; // furthest ahead a rival plans a pass around slower traffic
const PLAN_TIME = 1.9; // seconds of closing speed added to the look-ahead
const CLOSE = 10; // ... and the distance where it slows down behind one
const STOP_LOOK = 46; // road units a boxed-in rival looks ahead to brake in time
const SIDE_GAP = 8; // road units alongside where a lane is not clear to move into
const SIDE_EXTRA = 0.7; // extra clearance for a long vehicle (bus, truck, rival)
const LATERAL_SPEED = 1.15; // lane change speed in road half-widths per second
const HIT_W = 1.78; // half widths added: player plus rival, world units
const HIT_L = 4.0; // half lengths added, road units

const wrapDelta = (v) => mod(v + TRACK_LEN / 2, TRACK_LEN) - TRACK_LEN / 2;

export function buildRace(scene, env) {
  let time = 0;

  const rivals = GRID.map((g, i) => {
    const car = buildCar(scene, env, { compact: true });
    car.setStyle(g.type, CAR_COLORS[g.color].hex);
    car.visible = false;
    return {
      ...g,
      car,
      s: g.startDist,
      dist: g.startDist,
      x: g.lane,
      laneTarget: g.lane,
      xVel: 0,
      speed: 0,
      target: 0,
      braking: false,
      finished: false,
      finishTime: 0,
      hitCooldown: 0,
      jolt: 0,
      wobble: i * 2.1 + 0.7,
    };
  });

  // Distance ahead and speed of the nearest car in a lane of the track.
  function obstacleAhead(r, lane, look, state, traffic, rivals) {
    let near = Infinity;
    let speed = Infinity;
    const take = (dd, lat, sp) => {
      if (dd > 0.3 && dd < look && Math.abs(lat - lane) < 0.5 && dd < near) {
        near = dd;
        speed = sp;
      }
    };
    for (const t of traffic.cars) {
      const dd = wrapDelta(t.s - r.s);
      take(dd, t.lane + t.laneKick, t.speed);
      // A car that is signalling or moving over also blocks the lane it is
      // moving into, so the rival can pass on the other side.
      if (t.phase !== 0) take(dd, LANES[t.laneIdx], t.speed);
    }
    for (const o of rivals) {
      if (o !== r) take(wrapDelta(o.s - r.s), o.x, o.speed);
    }
    take(wrapDelta(state.pos - r.s), state.playerX, state.speed);
    return { near, speed };
  }

  // True when this lane is not clear to move into: a traffic car, another
  // rival or the player is alongside in the lane to enter, or in any lane
  // the rival has to cross to get there, or is behind and closing fast
  // enough to arrive while the rival crosses over.
  function laneHasCar(r, lane, state, traffic, rivals) {
    const right = lane > r.x + 0.02;
    const left = lane < r.x - 0.02;
    const inLane = right
      ? (lat) => lat > r.x + 0.02 && lat < lane + 0.5
      : left
        ? (lat) => lat < r.x - 0.02 && lat > lane - 0.5
        : (lat) => Math.abs(lat - lane) < 0.5;
    const blocks = (s, speed, halfLen = 2.4) => {
      const dd = wrapDelta(s - r.s);
      const side = SIDE_GAP + Math.max(0, halfLen - 2.4) * SIDE_EXTRA;
      // Do not pull into a lane with a slower car so close ahead that the
      // rival would reach it before the lane change is done.
      if (dd > 0) return dd < side + Math.max(0, r.speed - speed) * 0.5;
      return -dd < side + Math.max(0, speed - r.speed) * 0.7;
    };
    for (const t of traffic.cars) {
      const lat = t.lane + t.laneKick;
      if ((inLane(lat) || (t.phase !== 0 && inLane(LANES[t.laneIdx]))) && blocks(t.s, t.speed, t.halfLen)) return true;
    }
    for (const o of rivals) {
      if (o !== r && inLane(o.x) && blocks(o.s, o.speed)) return true;
    }
    return inLane(state.playerX) && blocks(state.pos, state.speed);
  }

  return {
    rivals,

    reset() {
      time = 0;
      for (const r of rivals) {
        r.s = r.startDist;
        r.dist = r.startDist;
        r.x = r.lane;
        r.laneTarget = r.lane;
        r.xVel = 0;
        r.speed = 0;
        r.target = 0;
        r.braking = false;
        r.finished = false;
        r.finishTime = 0;
        r.hitCooldown = 0;
        r.jolt = 0;
        r.car.setBrake(false);
      }
    },

    // Move every rival one frame and check for a touch with the player car.
    update(dt, state, traffic, onHit) {
      time += dt;
      for (const r of rivals) {
        r.hitCooldown = Math.max(0, r.hitCooldown - dt);
        r.jolt = Math.max(0, r.jolt - dt * 2.4);

        const h = carHandling(r.type);
        const paceScale = PACE_SCALE[settings.pace] || 1;
        let target = h.maxSpeed * r.pace * paceScale;

        // Ease off a little through the bends.
        const kappa = Math.abs(curveAt(r.s + 6));
        target *= 1 - clamp(kappa / 0.004, 0, 1) * 0.09;

        // Rubber band: a rival ahead of the player eases off a touch, and
        // one behind pushes a little harder, so the race stays close.
        const ahead = state.dist - r.dist;
        target *= 1 + clamp(ahead / 250, -1, 1) * 0.045;

        // Plan a pass early: the faster the rival closes on slower traffic,
        // the further ahead it looks, so it signals and moves over before it
        // has to brake behind it.
        const look = clamp(LOOK + Math.max(0, target - 12) * PLAN_TIME, LOOK, PLAN_MAX);

        // Pick a clear lane when a slower car, a rival or the player is
        // in the way ahead. A lane with a car alongside is not clear, and
        // a rival pulls back to its lane if one appears during a change.
        const cur = obstacleAhead(r, r.laneTarget, look, state, traffic, rivals);
        const home = LANES.reduce((a, b) => (Math.abs(b - r.x) < Math.abs(a - r.x) ? b : a));
        if (cur.near < look) {
          let bestLane = r.laneTarget;
          let bestScore = Infinity;
          for (const lane of LANES) {
            if (laneHasCar(r, lane, state, traffic, rivals)) continue;
            const c = obstacleAhead(r, lane, look, state, traffic, rivals);
            const blocked = c.near < look ? 6 + (look - c.near) * 0.3 : 0;
            const score = Math.abs(lane - r.laneTarget) * 1.5 + blocked + Math.abs(lane - r.x) * 0.15;
            if (score < bestScore) {
              bestScore = score;
              bestLane = lane;
            }
          }
          r.laneTarget = bestLane;
        } else if (r.laneTarget !== home && laneHasCar(r, r.laneTarget, state, traffic, rivals)) {
          r.laneTarget = home;
        }

        // Slow down behind a car still directly in front. A rival that cannot
        // change lane brakes smoothly and follows the car ahead at a safe gap.
        // During a lane change it judges the lane it is moving into as soon as
        // most of the car has crossed over, so it does not brake for the car
        // it is leaving.
        const judge = Math.abs(r.laneTarget - r.x) < 0.4 ? r.laneTarget : r.x;
        const close = obstacleAhead(r, judge, STOP_LOOK, state, traffic, rivals);
        if (close.near < STOP_LOOK) {
          const room = Math.max(0, close.near - 7);
          const allowed = close.speed + Math.sqrt(2 * h.brake * 0.65 * room);
          target = Math.min(target, room > 0 ? allowed : close.speed * 0.93);
        }

        // Smooth lane change.
        const dxMax = LATERAL_SPEED * dt;
        const step = clamp(r.laneTarget - r.x, -dxMax, dxMax);
        r.x += step;
        r.xVel += ((dt > 0 ? step / dt : 0) - r.xVel) * Math.min(1, dt * 6);

        // Speed follows the target with the car's own push and brakes.
        r.target = target;
        if (r.speed < target) r.speed = Math.min(target, r.speed + h.accel * 0.9 * dt);
        else r.speed = Math.max(target, r.speed - h.brake * 0.7 * dt);
        r.braking = r.speed > target + 0.8 || close.near < CLOSE;
        r.car.setBrake(r.braking);
        r.car.update(dt);

        const ds = r.speed * dt;
        r.s = mod(r.s + ds, TRACK_LEN);
        if (!r.finished) {
          r.dist += ds;
          if (r.dist >= RACE_DIST) {
            r.finished = true;
            const over = r.dist - RACE_DIST;
            r.finishTime = Math.max(0, state.raceTime + dt - (r.speed > 0 ? over / r.speed : 0));
          }
        }

        // Touch with the player car. A rival that runs into the back of the
        // player only slows itself; a rival ahead or alongside is a crash.
        const dp = wrapDelta(r.s - state.pos);
        const lat = Math.abs(state.playerX - r.x) * ROAD_HALF;
        if (r.hitCooldown <= 0 && state.crashCooldown <= 0 && Math.abs(dp) < HIT_L && lat < HIT_W) {
          r.hitCooldown = 1.0;
          r.jolt = 1;
          r.speed *= 0.62;
          const dir = state.playerX >= r.x ? 1 : -1;
          r.laneTarget = clamp(r.laneTarget - dir * 0.3, -0.7, 0.7);
          if (dp > -1.2 && onHit) onHit(r);
        }
      }
    },

    // Race order: finished cars first by time, then the rest by distance.
    order(state, playerFinished = false, playerTime = 0) {
      const list = [
        { name: 'You', you: true, finished: playerFinished, time: playerTime, dist: state.dist },
        ...rivals.map((r) => ({
          name: r.name,
          you: false,
          finished: r.finished,
          time: r.finishTime,
          dist: r.dist,
        })),
      ];
      list.sort((a, b) => {
        if (a.finished && b.finished) return a.time - b.time;
        if (a.finished !== b.finished) return a.finished ? -1 : 1;
        return b.dist - a.dist;
      });
      return list;
    },

    // Put the rival cars on the road near the player for the camera.
    place(playerPos, night, show) {
      const baseY = elevationAt(playerPos);
      for (const r of rivals) {
        r.car.setNight(night);
        let d = wrapDelta(r.s - playerPos);
        if (!show || d > VISIBLE - 8 || d < -5) {
          r.car.visible = false;
          continue;
        }
        const dd = Math.max(0, d);
        const wob = r.jolt;
        const slope = (elevationAt(r.s + 1.8) - elevationAt(r.s - 1.8)) / 3.6;
        const dx = (sampleX(dd + 1.4) - sampleX(dd - 1.4)) / 2.8;
        r.car.visible = true;
        r.car.position.set(
          sampleX(dd) + r.x * ROAD_HALF,
          elevationAt(r.s) - baseY + ROAD_Y + 0.006,
          -d
        );
        r.car.rotation.set(
          Math.atan(slope),
          -Math.atan(dx) - clamp(r.xVel * 0.06, -0.1, 0.1) + Math.sin(time * 26 + r.wobble) * 0.16 * wob,
          clamp(-r.xVel * 0.04, -0.07, 0.07) + Math.sin(time * 21 + r.wobble) * 0.07 * wob
        );
      }
    },
  };
}
