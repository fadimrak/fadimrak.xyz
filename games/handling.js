import { angleDiff, clamp } from './tracks.js';

const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
const mod = (n, k) => ((n % k) + k) % k;

export function racer(s, x) {
  return {
    s,
    x,
    y: 0,
    speed: 0,
    vx: 0,
    vy: 0,
    heading: 0,
    travel: 0,
    steer: 0,
    yawRate: 0,
    pitch: 0,
    roll: 0,
    jump: 0,
    nextRamp: 0,
    boost: 0,
    turbo: false,
    braking: false,
    slip: 0,
    wheelSpin: 0,
    throttle: 0,
    acceleration: 0,
    spray: 0,
    gear: 1,
    rpm: 0,
    shiftTime: 0,
  };
}

// A shared wave field drives buoyancy and the water mesh in scenery.js.
export function wave(x, z, t) {
  return 0.105 * Math.sin(0.28 * x + 0.34 * z - 2 * t) + 0.055 * Math.sin(0.68 * x - 0.19 * z + 3.1 * t);
}

export function floatBoat(r, track, time, dt) {
  const { targets, length } = track;
  const ramp = targets[mod(r.nextRamp, targets.length)];
  const ds = r.s - (ramp.s + length * Math.floor(r.nextRamp / targets.length));
  const aligned = Math.abs(r.x - ramp.x) < 3.6;
  const pos = track.at(r.s, r.x);
  const surface = wave(pos.x, pos.z, time);
  r.spray = Math.max(0, r.spray - 2.4 * dt);
  if (ds >= 0) {
    r.nextRamp++;
    if (aligned && !r.jump) {
      r.y = 2.09;
      r.vy = r.speed * 0.095;
      r.jump = dt;
    }
  }
  if (r.jump) {
    // No water drag, rudder authority or thrust until the hull makes contact.
    r.jump += dt;
    r.vy -= 9.81 * dt;
    r.y += r.vy * dt;
    r.pitch = damp(r.pitch, Math.atan2(r.vy, Math.max(9, r.speed)), 6, dt);
    if (r.y <= surface && r.vy < 0) {
      const impact = -r.vy;
      r.jump = 0;
      r.y = surface;
      r.vy = impact * 0.14;
      r.spray = clamp(impact / 8, 0.45, 1.3);
      r.speed *= 1 - clamp(0.003 * impact + 0.08 * Math.abs(r.roll), 0, 0.15);
      return true;
    }
  } else if (aligned && ds > -11 && ds < 0) {
    r.y = (ds + 11) * 0.19;
    r.vy = r.speed * 0.19;
    r.pitch = damp(r.pitch, 0.19, 14, dt);
  } else {
    const ride = surface + 0.045 + (0.045 * r.speed) / track.def.max;
    r.vy += ((ride - r.y) * 162 - 17 * r.vy) * dt;
    r.y += r.vy * dt;
    r.pitch = damp(r.pitch, 0.032 + r.vy * 0.022 + clamp(r.acceleration * 0.002, -0.04, 0.073), 8, dt);
  }
  return false;
}

// Lateral acceleration budget (m/s²). Aero adds grip at speed on asphalt.
const baseGrip = [26, 19, 59];
const aero = [0.005, 0.003, 0.0035];
const brakes = [37, 23, 56];

export function cornerPlan(track, s, speed) {
  const { mode, at, def } = track;
  const step = [6, 7, 13][mode];
  const decel = brakes[mode] * 0.81;
  let limit = def.max * 1.35,
    distance = 0,
    turn = 0,
    cornerSpeed = limit;
  for (let d = 0; d < Math.max(speed, def.max * 0.62) * 2.1; d += step) {
    const curve = at(s + d).curve;
    const k = Math.max(0.0001, Math.abs(curve) - aero[mode] * 0.84);
    const v2 = (baseGrip[mode] * 0.86) / k;
    const allowed = Math.sqrt(v2 + 2 * decel * Math.max(0, d - speed * 0.19));
    if (allowed < limit) {
      limit = allowed;
      distance = d;
      turn = Math.sign(curve);
      cornerSpeed = Math.sqrt(v2);
    }
  }
  return { limit, distance, turn, cornerSpeed };
}

function transmission(p, ratio, dt) {
  const up = [0, 0.24, 0.39, 0.53, 0.66, 0.79, 0.91, 1.05, 1.38];
  p.shiftTime = Math.max(0, p.shiftTime - dt);
  if (!p.shiftTime) {
    const gear = p.gear;
    if (gear < 8 && ratio > up[gear]) p.gear++;
    else if (gear > 1 && ratio < up[gear - 1] - 0.045) p.gear--;
    if (gear !== p.gear) p.shiftTime = 0.08;
  }
  p.rpm = clamp(ratio / up[p.gear], 0.2, 1.04);
}

function powertrain(race, dt, input, frame) {
  const {
    player: p,
    track: { mode, def },
  } = race;
  const air = mode === 2,
    sea = mode === 1;
  p.boost = Math.max(0, p.boost - dt);
  p.braking = air ? !!input.airBrake && p.speed >= 44 : !!input.down;
  const burning = input.boost && race.charge > 0 && !p.braking && !p.jump;
  race.charge = clamp(race.charge + (burning ? -0.36 : input.boost ? 0 : 0.014) * dt, 0, 1);
  p.turbo = !p.braking && (burning || p.boost > 0);
  const throttle = !p.braking && (air || input.up || p.turbo);
  p.throttle = damp(p.throttle, throttle ? 1 : 0, throttle ? 11 : 22, dt);
  const ratio = p.speed / def.max;
  if (mode === 0) transmission(p, ratio, dt);
  const power = def.accel * (1 - 0.28 * ratio) * p.throttle * (p.shiftTime ? 0.38 : 1);
  const drag = (sea ? 3.5 : air ? 1 : 1.75) + ratio ** 2 * (def.accel * 0.64);
  const gravity = 9.81 * Math.sin(air ? p.pitch : frame.pitch);
  const scrub = Math.abs(p.travel - p.heading) * (sea ? 17 : 11) + Math.abs(p.roll) * (air ? 15 : sea ? 9 : 0);
  let force = power - drag - gravity - scrub;
  if (p.braking) force = -brakes[mode] - 0.45 * drag - gravity;
  else if (p.turbo) force += def.accel * 1.28;
  if (p.jump) force = -1.05;
  p.acceleration = force;
  const minSpeed = air ? Math.min(p.speed, 44) : 0;
  p.speed = clamp(p.speed + dt * force, minSpeed, def.max * 1.35);
}

function steerVehicle(p, mode, dt, input, assisted) {
  const air = mode === 2,
    sea = mode === 1;
  const v = p.speed;
  const demand = Number(!!input.right) - Number(!!input.left);
  p.steer = damp(p.steer, demand, demand ? [10, 6, 6.8][mode] : [16, 8, 7.8][mode], dt);
  const maxLat = (baseGrip[mode] + aero[mode] * v * v) * (p.braking ? 0.76 : 1);
  const maxRate = maxLat / Math.max(16, v);
  const wheelRate = p.steer * Math.min(v * (sea ? 0.057 : 0.118), sea ? 1.26 : 1.58, maxRate * 1.17);
  let target = wheelRate;
  if (air) {
    const pitch = (Number(!!input.up) - Number(!!input.down)) * 0.37;
    p.pitch = damp(p.pitch, pitch, 5.25, dt);
    p.roll = damp(p.roll, -p.steer * 1.06, 6.75, dt);
    target = -Math.tan(p.roll) * Math.min(0.84, maxRate * 0.64);
  }
  if (assisted) {
    // Light damps overcorrection when the stick is released. It never centers position.
    target -= p.heading * (demand ? 0.36 : 2.55);
  }
  if (p.jump) target = 0;
  p.yawRate = damp(p.yawRate, clamp(target, -maxRate * 1.12, maxRate * 1.12), air ? 11 : sea ? 8 : 16, dt);
  p.heading += p.yawRate * dt;
  const grip = air ? 16 : sea ? 5.8 : 17;
  const response = (p.heading - p.travel) * grip;
  const rate = p.jump ? 0 : clamp(response, -maxRate, maxRate);
  p.travel += rate * dt;
  p.slip = Math.abs(p.heading - p.travel);
  // A sliding hull or tire cannot build unlimited yaw relative to its momentum.
  p.heading = p.travel + clamp(p.heading - p.travel, sea ? -0.42 : -0.25, sea ? 0.42 : 0.25);
  if (!air) {
    const load = clamp((rate * v) / maxLat, -1, 1);
    p.roll = damp(p.roll, load * (sea ? -0.28 : 0.035), sea ? 5 : 13, dt);
    if (!sea) p.pitch = damp(p.pitch, clamp(p.acceleration * 0.00075, -0.03, 0.018), 11, dt);
  }
}

function boundary(race, dt) {
  const {
    player: p,
    track: { mode, def },
  } = race;
  const air = mode === 2;
  const side = Math.sign(p.x);
  const edge = mode === 0 ? 8.66 : mode === 1 ? 13.45 : def.width;
  const vertical = air && Math.abs(p.y) > 23;
  if (Math.abs(p.x) <= edge && !vertical) return;
  let impact = 0;
  if (Math.abs(p.x) > edge) {
    const normal = Math.max(0, p.vx * side);
    impact = normal;
    const along = Math.max(0.5, p.speed * Math.cos(p.travel));
    p.x = side * edge;
    p.speed = Math.hypot(along, normal * 0.23) * Math.exp(-dt * 0.82);
    p.travel = -side * Math.atan2(normal * 0.23, along);
    p.heading = p.travel + clamp(p.heading - p.travel, -0.12, 0.12);
    p.yawRate *= 0.42;
    p.vx = -side * normal * 0.23;
  }
  if (vertical) {
    p.y = Math.sign(p.y) * 23;
    impact = Math.max(impact, Math.abs(p.vy));
    p.pitch = -Math.sign(p.y) * 0.055;
    p.vy = 0;
    p.speed *= 1 - dt * 1.5;
  }
  if (impact > 3 && race.bump <= 0) {
    p.speed *= 1 - clamp(impact * 0.005, 0.03, 0.22);
    race.bump = 0.55;
    race.notify(['Barrier hit', 'Outside buoys', 'Off course'][mode], 'bump');
  }
}

// Integrate independent heading and velocity in the track's moving frame. Subtract
// the actual tangent change so a free-running vehicle keeps its world direction.
export function drive(race, dt, input) {
  const { player: p, track, assisted } = race;
  const { mode, at } = track;
  const f = at(p.s);
  powertrain(race, dt, input, f);
  steerVehicle(p, mode, dt, input, assisted);
  // The spline is measured along the slope. A car follows the road, whereas
  // a level jet flies across the horizontal projection of a rising course.
  const air = mode === 2;
  const speed = air ? p.speed * Math.cos(p.pitch) : p.speed;
  const slope = Math.cos(f.pitch);
  const scale = air ? slope - f.curve * p.x : 1 - slope * f.curve * p.x;
  const ds = (speed * Math.max(0, Math.cos(p.travel)) * dt) / Math.max(0.38, scale);
  p.vx = speed * Math.sin(p.travel);
  p.s += ds;
  p.x += dt * p.vx;
  const next = at(p.s);
  const frameTurn = angleDiff(f.yaw, next.yaw);
  p.heading += frameTurn;
  p.travel += frameTurn;
  if (mode === 2) {
    p.vy = p.speed * Math.sin(p.pitch);
    p.y += p.vy * dt - (next.y - f.y) * (assisted ? 0.65 : 1);
  }
  if (mode === 1 && floatBoat(p, track, race.time, dt)) race.notify('Splashdown!', 'splash');
  if (mode === 0) p.wheelSpin += dt * p.speed;
  boundary(race, dt);
}
