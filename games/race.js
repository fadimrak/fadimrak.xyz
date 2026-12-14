import { clamp, timeText } from './tracks.js';
import { racer, drive, cornerPlan, floatBoat } from './handling.js';

export { events, rounds, course, timeText, clamp } from './tracks.js';
const mod = (n, k) => ((n % k) + k) % k;

export class Race {
  constructor(track, notify, relay = false, previous = null, assisted = true) {
    this.track = track;
    this.assisted = assisted;
    this.planning = 0;
    this.plan = cornerPlan(track, 0, 0);
    this.notify = notify;
    this.laps = relay ? 1 : 2;
    const { width, spacing } = track.def;
    this.player = racer(0, -width * 0.28);
    this.rivals = Array.from({ length: 5 }, (_, i) => racer((i + 1) * spacing, (i % 2 ? -0.28 : 0.28) * width));
    this.charge = 0.6;
    this.rank = 6;
    this.lap = 1;
    this.splits = previous ? [...previous.splits] : [];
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
    this.player.pitch = this.track.at(0).pitch;
    this.player.x = 0;
    this.rivals.forEach((r, i) => {
      const old = previous.rivals[i];
      r.speed = old.speed * ratio;
      r.s = (old.s - previous.player.s) * ratio;
      r.x = (old.x * this.track.def.width) / previous.track.def.width;
      const { targets, length } = this.track;
      r.nextRamp =
        Math.floor(r.s / length) * targets.length + targets.filter((t) => t.s < mod(r.s, length)).length;
    });
  }

  update(dt, input) {
    if (this.finished) return;
    const p = this.player,
      { mode, targets, length } = this.track;
    const air = mode === 2,
      sea = mode === 1;

    this.time += dt;
    this.bump -= dt;
    drive(this, dt, input);
    this.planning -= dt;
    if (this.planning <= 0) {
      this.planning = 0.08;
      this.plan = cornerPlan(this.track, p.s, p.speed);
      for (const r of this.rivals) r.plan = cornerPlan(this.track, r.s, r.speed);
    }
    this.updateRivals(dt);
    this.rank = 1 + this.rivals.filter((r) => r.s > p.s).length;

    const target = targets[this.next % targets.length];
    const ds = p.s - (target.s + length * Math.floor(this.next / targets.length));
    const dx = Math.abs(p.x - target.x);
    if (ds >= 0) {
      this.next++;
      if (air ? Math.hypot(dx, p.y - target.y) < 7.8 : dx < (sea ? 3.6 : 2.45)) {
        this.streak++;
        this.hits++;
        this.charge = Math.min(1, this.charge + (air ? 0.23 : 0.34));
        p.boost = air ? 0.38 : sea ? 0.68 : 0.47;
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
      this.splits.push(this.time);
      this.lap = 2;
      this.notify('Final lap · ' + timeText(this.time), 'lap');
    }
    if (p.s >= length * this.laps) {
      this.splits.push(this.laps === 1 ? this.time : this.time - this.splits[0]);
      this.finished = true;
    }
  }

  updateRivals(dt) {
    const p = this.player,
      { def, at, mode, length } = this.track;
    const air = mode === 2,
      sea = mode === 1;
    this.drafting = false;
    this.rivals.forEach((r, i) => {
      const bend = at(r.s + Math.max(14, r.speed * 0.46)).curve;
      const wave = Math.sin(this.time * 0.72 + i * 3.2);
      const ability = (sea ? 0.56 : 0.61) + 0.052 * i + 0.024 * wave;
      const limit = Math.min(def.max, r.plan.limit);
      r.turbo = limit === def.max && Math.sin(this.time * 1.35 + i * 2) > 0.72;
      const speed = limit * (ability + (r.turbo ? 0.14 : 0));
      r.braking = r.speed > speed + 1.5;
      r.speed += clamp(speed - r.speed, -dt * (air ? 56 : sea ? 24 : 40), dt * def.accel * (0.54 + i * 0.045));
      r.s += r.speed * dt;
      const gap = mod(r.s - p.s + length / 2, length) - length / 2;
      const lane = [-0.02, -0.59, 0.6, -0.28, 0.32][i];
      let aim = def.width * (lane + 0.09 * wave) + clamp(bend * 100, -1.7, 1.7);
      // Leave space alongside. Faster rivals look for a passing lane before
      // reaching the rear of the player, then return to their racing line.
      const passing = gap < 0 && gap + Math.max(0, r.speed - p.speed) * 0.85 > -9;
      const clearance = air ? 5.4 : sea ? 3.5 : 2.9;
      if ((passing || Math.abs(gap) < 6) && Math.abs(p.y - r.y) < 3 && Math.abs(aim - p.x) < clearance) {
        const side = Math.sign(r.x - p.x) || 1;
        const target = p.x + side * clearance;
        aim = Math.abs(target) < def.width - 0.7 ? target : p.x - side * clearance;
      }
      r.vx = clamp((aim - r.x) * 1.6, -r.speed * 0.28, r.speed * 0.28);
      r.x += r.vx * dt;
      r.travel = Math.atan2(r.vx, Math.max(12, r.speed));
      r.heading = r.travel;
      r.steer = clamp(bend * r.speed, -1, 1);
      r.roll = r.steer * (air ? -0.8 : sea ? -0.21 : 0.025);
      r.wheelSpin += r.speed * dt;
      if (air) r.y = Math.sin(r.s * 0.013 + i * 2) * 6;
      if (sea) floatBoat(r, this.track, this.time, dt);
      const dx = p.x - r.x;
      if (mode === 0 && gap > 4.5 && gap < 27 && Math.abs(dx) < 1.9 && p.speed > 22) this.drafting = true;
      if (this.bump > 0 || r.s >= length * this.laps || Math.abs(p.y - r.y) > (air ? 2 : 1.55)) return;
      if (Math.abs(gap) < (air ? 5 : sea ? 4.7 : 4.15) && Math.abs(dx) < (air ? 4.2 : sea ? 2.45 : 2.12)) {
        // Exchange longitudinal momentum on rear impacts, and push apart on side contact.
        const push = dx > 0 ? 1 : -1;
        const closing = (p.speed - r.speed) * Math.sign(gap);
        if (closing > 0 && Math.abs(dx) < 1.65) {
          const impulse = Math.sign(gap) * closing * 0.46;
          p.speed -= impulse;
          r.speed += impulse;
        }
        p.travel += push * Math.min(0.23, 6 / Math.max(p.speed, 1));
        p.yawRate += push * 0.26;
        r.x -= push * 1.04;
        p.speed *= 0.965;
        this.bump = 0.54;
        this.notify('Contact', 'bump');
      }
    });
    if (this.drafting) this.charge = Math.min(1, this.charge + 0.23 * dt);
  }
}
