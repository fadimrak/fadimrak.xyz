// Run with Node 22.7+ using node --test tests/race.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race, course, timeText } from '../games/race.js';

const tracks = [0, 1, 2].map(course);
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
    assert.equal(race.finished, false);
    race.player.s = track.length * 2 - 0.1;
    race.next = track.targets.length * 2;
    race.update(step, gas);
    assert.ok(race.finished);
    const time = race.time;
    race.update(step, gas);
    assert.equal(race.time, time);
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
    for (let i = 0; i < 165; i++) race.update(step, gas);
    assert.equal(race.hits, 1);
    if (track.mode === 1) assert.equal(race.player.y, 0);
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
