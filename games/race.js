import { CatmullRomCurve3, Vector3 } from './vendor/three.module.min.js';

export const events = [
  {
    title: 'Formula Rush',
    venue: 'Azure Coast',
    category: 'Open-wheel racing',
    tip: 'Stay close behind a rival to charge boost. Steer into bends early and hit the yellow arrows for a burst of speed.',
    width: 8.5,
    max: 79,
    accel: 26,
    steer: 16,
    grip: 10,
    spacing: 6,
    path: [
      [0, 0, 6],
      [0, -160, 6],
      [80, -255, 11],
      [220, -245, 20],
      [320, -325, 22],
      [420, -275, 12],
      [395, -155, 6],
      [280, -70, 5],
      [340, 45, 7],
      [470, 120, 14],
      [410, 240, 23],
      [250, 285, 18],
      [170, 205, 12],
      [58, 175, 7],
      [0, 105, 6],
    ],
    targets: [-0.42, 0.51, -0.45, 0.42, 0.12, -0.49, 0.47, -0.28],
  },
  {
    title: 'Hydro Blitz',
    venue: 'Reef Lagoon',
    category: 'Powerboat racing',
    tip: 'Line up with yellow ramps to jump and recharge boost. Turn early to account for the slide, and stay inside the buoys.',
    width: 14,
    max: 62,
    accel: 19,
    steer: 19,
    grip: 4.3,
    spacing: 8,
    path: [
      [0, 0],
      [-10, -155],
      [100, -220],
      [165, -115],
      [300, -150],
      [410, -90],
      [325, 20],
      [400, 130],
      [315, 250],
      [235, 190],
      [178, 70],
      [85, 122],
      [0, 100],
    ],
    targets: [-0.27, 0.48, -0.41, 0.4, -0.14, -0.47, 0.38],
  },
  {
    title: 'Sky Surge',
    venue: 'Solstice Peaks',
    category: 'Jet racing',
    tip: 'The throttle is automatic. Steer, climb and dive to fly through the gold rings. Chain hits to keep your boost charged.',
    width: 23,
    max: 136,
    accel: 42,
    steer: 29,
    grip: 5.3,
    spacing: 14,
    path: [
      [0, 0, 142],
      [0, -310, 129],
      [168, -490, 162],
      [425, -410, 194],
      [705, -515, 138],
      [865, -290, 109],
      [665, -104, 161],
      [490, 64, 178],
      [702, 245, 129],
      [575, 455, 139],
      [340, 390, 196],
      [149, 490, 152],
      [-45, 312, 124],
    ],
    targets: [
      [0, 0],
      [0.4, 6],
      [0.51, -4],
      [0.12, -9],
      [-0.44, -5],
      [-0.5, 6],
      [-0.1, 10],
      [0.4, 3],
      [0.58, -5],
      [0.27, -9],
      [-0.26, 0],
      [-0.5, 8],
      [-0.32, 2],
      [0.14, -6],
      [0.54, -8],
      [0.37, 4],
      [0, 9],
      [-0.34, 2],
      [-0.48, -6],
    ],
  },
];

export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const mix = (a, b, t) => a + (b - a) * t;
const tau = 2 * Math.PI;
const mod = (x, n) => ((x % n) + n) % n;
const angleDiff = (a, b) => mod(b - a + Math.PI, tau) - Math.PI;

export function timeText(t) {
  const ticks = Math.round(t * 100);
  const two = (n) => String(n).padStart(2, '0');
  return Math.floor(ticks / 6000) + ':' + two(Math.floor(ticks / 100) % 60) + '.' + two(ticks % 100);
}

// Sample equal distances once. Driving, track geometry and the map use the same frame.
export function course(mode) {
  const def = events[mode];
  const curve = new CatmullRomCurve3(
    def.path.map(([x, z, y = 0]) => new Vector3(x, y, z)),
    true,
  );
  curve.arcLengthDivisions = 2048;
  const length = Math.round(curve.getLength());
  const frames = Array.from({ length }, (_, i) => {
    const { x, y, z } = curve.getPointAt(i / length);
    const dir = curve.getTangentAt(i / length);
    return { x, y, z, yaw: Math.atan2(-dir.x, -dir.z), pitch: Math.asin(dir.y) };
  });
  for (let i = 0; i < length; i++) {
    // Positive curvature is a right turn.
    frames[i].curve = -angleDiff(frames[mod(i - 9, length)].yaw, frames[(i + 9) % length].yaw) / 18;
  }
  function at(s, side = 0, up = 0) {
    s = mod(s, length);
    const i = Math.floor(s),
      t = s - i,
      a = frames[i],
      b = frames[(i + 1) % length];
    const yaw = a.yaw + angleDiff(a.yaw, b.yaw) * t;
    return {
      x: mix(a.x, b.x, t) + side * Math.cos(yaw),
      y: mix(a.y, b.y, t) + up,
      z: mix(a.z, b.z, t) - side * Math.sin(yaw),
      yaw,
      pitch: mix(a.pitch, b.pitch, t),
      curve: mix(a.curve, b.curve, t),
    };
  }
  const targets = def.targets.map((v, i) => {
    const [x, y] = Array.isArray(v) ? v : [v, 0];
    return { s: (length * (i + 0.58)) / def.targets.length, x: x * def.width, y };
  });
  return { mode, def, length, at, frames, targets };
}

function racer(s, x) {
  return { s, x, y: 0, speed: 0, vx: 0, vy: 0, jump: 0, boost: 0, turbo: false, nextRamp: 0 };
}

// Start the arc at the lip of the ramp, preserving the boat's height on takeoff.
function jumpBoat(r, track, dt) {
  const { targets, length } = track;
  const ramp = targets[mod(r.nextRamp, targets.length)];
  const ds = r.s - (ramp.s + length * Math.floor(r.nextRamp / targets.length));
  const aligned = Math.abs(r.x - ramp.x) < 3.6;
  if (ds >= 0) {
    r.nextRamp++;
    if (aligned) r.jump = 1.28;
  }
  const airborne = r.jump > 0;
  r.jump = Math.max(0, r.jump - dt);
  const t = r.jump / 1.28;
  r.y = airborne ? t * (2.09 + 16 * (1 - t)) : aligned && ds > -11 && ds < 0 ? (ds + 11) * 0.19 : 0;
  return airborne && !r.jump;
}

export class Race {
  constructor(track, notify, relay = false, previous = null) {
    this.track = track;
    this.notify = notify;
    this.laps = relay ? 1 : 2;
    const { width, spacing } = track.def;
    this.player = racer(0, -width * 0.28);
    this.rivals = Array.from({ length: 5 }, (_, i) => racer((i + 1) * spacing, (i % 2 ? -0.28 : 0.28) * width));
    this.charge = 0.6;
    this.rank = 6;
    this.lap = 1;
    this.time = this.hits = this.streak = this.next = this.bump = 0;
    this.elapsed = 0;
    this.finished = false;
    if (previous) this.switchFrom(previous);
  }

  // Keep the gaps in seconds across vehicles with very different top speeds.
  switchFrom(previous) {
    const ratio = this.track.def.max / previous.track.def.max;
    this.elapsed = previous.elapsed + previous.time;
    this.hits = previous.hits;
    this.rank = previous.rank;
    this.charge = previous.charge;
    this.player.speed = previous.player.speed * ratio;
    this.player.x = 0;
    this.rivals.forEach((r, i) => {
      const old = previous.rivals[i];
      r.speed = old.speed * ratio;
      r.s = (old.s - previous.player.s) * ratio;
      r.x = (old.x * this.track.def.width) / previous.track.def.width;
      r.nextRamp = Math.floor((r.s * this.track.targets.length) / this.track.length + 0.42);
    });
  }

  update(dt, input) {
    if (this.finished) return;
    const p = this.player,
      { def, mode, at, targets, length } = this.track;
    const air = mode === 2,
      sea = mode === 1;
    const road = at(p.s);
    this.time += dt;
    this.bump -= dt;
    p.boost = Math.max(0, p.boost - dt);
    const gas = air || input.up;
    const brake = !air && input.down;
    const burning = input.boost && this.charge > 0 && !brake;
    p.turbo = burning || p.boost > 0;
    this.charge = clamp(this.charge + (burning ? -0.36 : input.boost ? 0 : 0.021) * dt, 0, 1);
    const max = def.max * (p.turbo ? 1.34 : 1);
    if (brake) p.speed -= dt * 45;
    else if (p.turbo || gas) {
      if (p.speed < max)
        p.speed = Math.min(max, p.speed + dt * def.accel * (p.turbo ? 1.85 : 1 - (0.36 * p.speed) / max));
      else p.speed = Math.max(max, p.speed - dt * 29);
    } else p.speed -= dt * (7 + 0.12 * p.speed);
    p.speed = Math.max(0, p.speed);

    // Lateral momentum and the outward pull in bends are stronger in the boat.
    const speed = p.speed / def.max;
    const steer = input.right - input.left;
    const drift = road.curve * p.speed * speed * (air ? 4 : sea ? 9 : 6);
    const lateral = steer * def.steer * Math.min(1, speed * 2) * (p.jump > 0 ? 0.32 : 1) - drift;
    p.vx += (lateral - p.vx) * dt * def.grip;
    p.x += p.vx * dt;
    const edge = def.width - (air ? 0 : 1.1);
    if (Math.abs(p.x) > edge) {
      const sign = Math.sign(p.x);
      p.x = edge * sign;
      p.vx = -sign * Math.min(9, Math.abs(p.vx) * 0.35 + speed * 3.5);
      if (!air && p.jump <= 0) {
        p.speed *= this.bump <= 0 ? 0.83 : 1 - 0.7 * dt;
        if (this.bump <= 0 && speed > 0.35) {
          this.notify(sea ? 'Outside buoys' : 'Barrier hit', 'bump');
          this.bump = 0.65;
        }
      }
    }
    if (air) {
      p.vy += ((input.up - input.down) * 21 - p.vy) * dt * 6.5;
      p.y = clamp(p.y + p.vy * dt, -15, 15);
    }
    // Taking the inside line shortens a turn. Rivals stay in separate lanes.
    p.s += (p.speed * dt) / clamp(1 - road.curve * p.x, 0.85, 1.17);
    this.updateRivals(dt);
    this.rank = 1 + this.rivals.filter((r) => r.s > p.s).length;

    const target = targets[this.next % targets.length];
    const ds = p.s - (target.s + length * Math.floor(this.next / targets.length));
    const dx = Math.abs(p.x - target.x);
    if (sea && jumpBoat(p, this.track, dt)) this.notify('Splashdown!', 'splash');
    if (ds >= 0) {
      this.next++;
      if (air ? Math.hypot(dx, p.y - target.y) < 7.8 : dx < (sea ? 3.6 : 2.45)) {
        this.streak++;
        this.hits++;
        this.charge = Math.min(1, this.charge + (air ? 0.23 : 0.34));
        p.boost = air ? 0.55 : 1.08;
        this.notify(
          air
            ? this.streak > 1
              ? 'Ring streak ×' + this.streak
              : 'Ring boost'
            : sea
              ? 'Air time!'
              : 'Speed boost',
          'boost',
        );
      } else {
        this.streak = 0;
        if (air) {
          p.speed *= 0.87;
          this.notify('Ring missed', 'miss');
        }
      }
    }
    if (this.laps === 2 && this.lap === 1 && p.s >= length) {
      this.lap = 2;
      this.notify('Final lap', 'lap');
    }
    if (p.s >= length * this.laps) this.finished = true;
  }

  updateRivals(dt) {
    const p = this.player,
      { def, at, mode, length } = this.track;
    const air = mode === 2,
      sea = mode === 1;
    let drafting = false;
    this.rivals.forEach((r, i) => {
      const bend = at(r.s + def.max * 0.4).curve;
      const wave = Math.sin(this.time * 0.72 + i * 3.2);
      const ability = (air ? 0.92 : 0.86) + 0.027 * i + 0.036 * wave;
      // Rivals use short bursts on straights and ease off on corner entry.
      const gapSeconds = (p.s - r.s) / def.max;
      const pace = clamp(gapSeconds * 0.072, -0.07, 0.145);
      r.turbo = Math.sin(this.time * 1.35 + i * 2) > 0.65 && Math.abs(bend) < 0.009;
      const speed =
        def.max * (ability + pace + (r.turbo ? 0.14 : 0) - Math.min(0.17, Math.abs(bend) * (air ? 4 : 7)));
      const accel = def.accel * (0.7 + i * 0.048);
      r.speed += clamp(speed - r.speed, -dt * 38, dt * accel);
      r.s += r.speed * dt;
      const lane = [-0.02, -0.59, 0.6, -0.28, 0.32][i];
      const aim = def.width * (lane + 0.12 * wave) + clamp(bend * 75, -1.3, 1.3);
      r.vx = (aim - r.x) * 1.5;
      r.x += r.vx * dt;
      if (air) r.y = Math.sin(r.s * 0.013 + i * 2) * 6;
      if (sea) jumpBoat(r, this.track, dt);
      const gap = mod(r.s - p.s + length / 2, length) - length / 2;
      const dx = p.x - r.x;
      if (mode === 0 && gap > 4.5 && gap < 27 && Math.abs(dx) < 1.9 && p.speed > 22) drafting = true;
      if (this.bump > 0 || r.s >= length * this.laps || Math.abs(p.y - r.y) > (air ? 2 : 1.5)) return;
      if (Math.abs(gap) < (air ? 5 : 3.8) && Math.abs(dx) < (air ? 4.2 : 2.15)) {
        const push = dx > 0 ? 1 : -1;
        p.vx += push * 8;
        r.x -= push * 1.1;
        p.speed *= 0.87;
        this.bump = 0.6;
        this.notify('Contact', 'bump');
      }
    });
    this.drafting = drafting;
    if (drafting) this.charge = Math.min(1, this.charge + 0.24 * dt);
  }
}
