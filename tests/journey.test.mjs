import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { sampleJourney, sampleArrival, sampleGuide, phaseForProgress, pacedJourneyProgress, spaceJourneyProgress, sceneExitInset, shouldHoldSceneExit } from '../src/components/journey.js';
import { MOON_SEAT_POSITION, PLANET_ROW_Z } from '../src/components/sceneConstants.js';

test('the marquee waits until landing and sitting finish', () => {
  assert.equal(shouldHoldSceneExit(0.6, 800, 1000), true);
  assert.equal(shouldHoldSceneExit(0.83, 1000, 1000), true);
  assert.equal(shouldHoldSceneExit(0.84, 1000, 1000), false);
  assert.equal(shouldHoldSceneExit(0.5, 1800, 1000), false);
});

test('the fixed scene clips exactly above the entering tech-stack section', () => {
  assert.equal(sceneExitInset(1800, 1000), 0);
  assert.equal(sceneExitInset(1000, 1000), 0);
  assert.equal(sceneExitInset(600, 1000), 400);
  assert.equal(sceneExitInset(0, 1000), 1000);
  assert.equal(sceneExitInset(-200, 1000), 1000);
});

test('flight begins when the star field enters and completes at the same exit', () => {
  assert.equal(spaceJourneyProgress(900, 4000, 1000), 0);
  assert.equal(spaceJourneyProgress(850, 4000, 1000), 0);
  assert.ok(spaceJourneyProgress(800, 4000, 1000) > 0);
  assert.ok(spaceJourneyProgress(400, 4000, 1000) > 0.06);
  assert.equal(spaceJourneyProgress(-3000, 4000, 1000), 1);
});

test('guide glides between section anchors continuously and settles at each stop', () => {
  const stops = [0, 200, 600, 1000, 2000, 2200, 2600];
  assert.deepEqual(sampleGuide(0, stops), [0.34, 0.80]);
  assert.deepEqual(sampleGuide(2600, stops), [0.24, 0.72]);
  assert.ok(sampleGuide(1000, stops)[0] > sampleGuide(600, stops)[0]);
  // Holds in the gap beside the cards while they pass, then moves on.
  for (const scroll of [1000, 1300, 1700, 2000]) assert.deepEqual(sampleGuide(scroll, stops), sampleGuide(1000, stops));
  assert.ok(sampleGuide(2200, stops)[0] < sampleGuide(2000, stops)[0]);
  for (const boundary of stops.slice(1)) {
    const before = sampleGuide(boundary - 0.001, stops), after = sampleGuide(boundary + 0.001, stops);
    assert.ok(Math.hypot(before[0] - after[0], before[1] - after[1]) < 0.00001);
  }
});

test('travel, touchdown and sitting are continuous and reverse exactly', () => {
  const forward = [];
  for (let i = 0; i <= 1000; i++) {
    const position = new Vector3(); sampleJourney(i / 1000, position); forward.push(position);
    if (i) assert.ok(position.distanceTo(forward[i - 1]) < 0.06);
  }
  for (let i = 1000; i >= 0; i--) {
    const position = new Vector3(); sampleJourney(i / 1000, position);
    assert.deepEqual(position.toArray(), forward[i].toArray());
  }
  const position = new Vector3();
  const yaw = sampleJourney(1, position);
  assert.deepEqual(position.toArray(), MOON_SEAT_POSITION);
  const direction = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  assert.ok(direction.dot(new Vector3(-position.x, 0, PLANET_ROW_Z - position.z).normalize()) > 0.9999);
});

test('touchdown precedes sitting, with normalized pose weights at every scroll position', () => {
  assert.equal(sampleArrival(0.52).flightWeight, 1);
  assert.ok(Math.abs(sampleArrival(0.68).touchdown - 1) < 1e-12);
  assert.equal(sampleArrival(0.68).seatedWeight, 0);
  assert.ok(Math.abs(sampleArrival(0.84).seatedWeight - 1) < 1e-12);
  for (let i = 0; i <= 1000; i++) {
    const a = sampleArrival(i / 1000);
    assert.ok(Math.abs(a.flightWeight + a.landingWeight + a.seatedWeight - 1) < 1e-9);
  }
});

test('gallery reserves the final 35 percent of the scroll track for projects', () => {
  assert.equal(pacedJourneyProgress(0), 0);
  assert.equal(pacedJourneyProgress(1), 1);
  assert.equal(phaseForProgress(pacedJourneyProgress(0.65)), 'seated');
  let previous = 0;
  for (let i = 0; i <= 1000; i++) {
    const p = pacedJourneyProgress(i / 1000);
    assert.ok(p >= previous && p - previous < 0.002);
    previous = p;
  }
});
