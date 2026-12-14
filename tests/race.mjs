// Run with Node 22.7+ using node --test tests/race.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race, course, timeText, rounds } from '../games/race.js';
import { angleDiff } from '../games/tracks.js';

const tracks = [0, 1, 2].map((mode) => course(mode));
const gas = { up: true, down: false, left: false, right: false, boost: false };
const step = 1 / 120;

test('two laps, one finish, and a frozen result', () => {
  for (const track of tracks) {
    const race = new Race(track, () => {});
    race.player.s = track.length - 0.1;
    race.player.speed = track.def.max;
    race.next = track.targets.length;
    race.update(step, gas);
    assert.equal(race.lap, 2);
    assert.deepEqual(race.splits, [step]);
    assert.equal(race.finished, false);
    race.player.s = track.length * 2 - 0.1;
    race.next = track.targets.length * 2;
    race.update(step, gas);
    assert.ok(race.finished);
    const time = race.time;
    race.update(step, gas);
    assert.equal(race.time, time);
    assert.deepEqual(race.splits, [step, step]);
  }
  assert.equal(timeText(59.999), '1:00.00');
});

test('each type of target awards boost once and the boat lands', () => {
  for (const track of tracks) {
    const race = new Race(track, () => {});
    const { s, x, y } = track.targets[0];
    Object.assign(race.player, { s: s - 0.1, x, y, speed: track.def.max });
    race.update(step, gas);
    assert.ok(race.charge > 0.8);
    assert.ok(race.player.boost > 0);
    if (track.mode === 1) assert.ok(race.player.y > 2);
    for (let i = 0; i < 225; i++) race.update(step, gas);
    assert.equal(race.hits, 1);
    if (track.mode === 1) {
      assert.equal(race.player.jump, 0);
      assert.ok(Math.abs(race.player.y) < 0.38);
    }
  }
});

test('relay carries gaps, time, hits and charge even for boats behind the start', () => {
  let race = new Race(tracks[0], () => {}, true);
  for (const [i, track] of tracks.entries()) {
    race.player.s = track.length - 0.1;
    race.player.speed = track.def.max;
    race.rivals.forEach((v, j) => (v.s = race.player.s + track.def.max * (j - 3)));
    race.next = track.targets.length;
    race.time = 21;
    race.hits = 3;
    race.update(step, gas);
    assert.ok(race.finished);
    assert.deepEqual(race.splits, Array(i + 1).fill(21 + step));
    if (i === 2) break;
    const next = new Race(tracks[i + 1], () => {}, true, race);
    assert.equal(next.elapsed, race.elapsed + race.time);
    assert.equal(next.hits, race.hits);
    assert.equal(next.rank, race.rank);
    assert.equal(next.charge, race.charge);
    assert.ok(next.rivals[0].s < 0);
    for (let j = 0; j < 600; j++) next.update(step, gas);
    assert.ok(next.rivals.every((v) => Number.isFinite(v.s + v.y)));
    race = next;
  }
});

test('each venue is a distinct, closed route with ordered gates', () => {
  const keys = new Set();
  for (const [j, row] of rounds.entries())
    for (const [i, venue] of row.entries()) {
      const t = course(i, j);
      assert.equal(t.def.venue, venue.venue);
      assert.deepEqual(t.at(t.length), t.at(0));
      assert.deepEqual(t.at(-2), t.at(t.length - 2));
      assert.ok(t.targets.every((g, k) => g.s > (t.targets[k - 1]?.s ?? 0) && g.s < t.length));
      keys.add(t.length);
    }
  assert.equal(keys.size, 9);
});

test('with steering assist off an unsteered vehicle holds world heading through a bend', () => {
  for (const track of tracks) {
    const race = new Race(track, () => {}, false, null, false);
    race.rivals = [];
    const p = race.player;
    p.speed = 34;
    p.s = track.frames.findIndex((f) => f.curve > 0.009);
    race.next = track.targets.filter((t) => t.s < p.s).length;
    const start = track.at(p.s).yaw;
    for (let i = 0; i < 42; i++) race.update(step, gas);
    assert.ok(Math.abs(p.heading) > 0.04);
    assert.ok(Math.abs(angleDiff(start, track.at(p.s).yaw - p.heading)) < 1e-6);
  }
});

test('fast boat launches travel farther, landing back on the water', () => {
  const t = tracks[1],
    target = t.targets[0];
  const distance = (speed) => {
    const race = new Race(t, () => {});
    race.rivals = [];
    Object.assign(race.player, { s: target.s - 0.05, x: target.x, speed });
    race.update(step, gas);
    assert.ok(race.player.jump);
    for (let k = 0; k < 360 && race.player.jump; k++) race.update(step, gas);
    assert.equal(race.player.jump, 0);
    return race.player.s - target.s;
  };
  assert.ok(distance(58) > distance(32) * 1.5);
});

test('a level jet holds altitude with assist off and its air brake scrubs speed', () => {
  const track = tracks[2];
  const race = new Race(track, () => {}, false, null, false);
  race.rivals = [];
  const p = race.player;
  p.speed = 104;
  const start = track.at(p.s).y;
  for (let i = 0; i < 60; i++) race.update(step, { airBrake: true });
  assert.ok(p.speed < 80 && p.speed > 44);
  assert.ok(Math.abs(p.y) > 0.1);
  assert.ok(Math.abs(track.at(p.s).y + p.y - start) < 1e-6);
});

test('braking slows the car and downshifts without spending boost', () => {
  const race = new Race(tracks[0], () => {});
  race.rivals = [];
  for (let i = 0; i < 230; i++) race.update(step, gas);
  const { gear, speed } = race.player;
  const charge = race.charge;
  assert.ok(gear > 1);
  for (let i = 0; i < 135; i++) race.update(step, { down: true, boost: true });
  assert.ok(race.player.gear < gear);
  assert.ok(race.player.speed < speed * 0.2);
  assert.ok(race.charge >= charge);
});
