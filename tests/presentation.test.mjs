import test from 'node:test';
import assert from 'node:assert/strict';
import { presentationNearDescription, presentationDirection, aimedPresentationDirection } from '../src/components/presentation.js';

test('presenting points toward nearby copy, never through an occupied card', () => {
  const copy = [{ left: 600, right: 900, top: 300, bottom: 700 }];
  assert.ok(presentationNearDescription([0.4, 0.65], copy, 1000, 1000).weight > 0.5);
  assert.equal(presentationNearDescription([0.4, 0.65], copy, 1000, 1000).side, 1);
  assert.equal(presentationNearDescription([0.95, 0.65], copy, 1000, 1000).side, -1);
  assert.equal(presentationNearDescription([0.7, 0.65], copy, 1000, 1000).weight, 0);
  assert.equal(presentationNearDescription([0.4, 0.65], [{ ...copy[0], top: 1100, bottom: 1400 }], 1000, 1000).weight, 0);
});

test('gesture mirrors the raised and supporting arms correctly', () => {
  // The raised forearm angles up and outward toward the description, between
  // about 30 and 60 degrees: never straight up (that read as an Egyptian pose).
  for (const [forearm, hand, side] of [['forearm_stretch_l_016', 'hand_l_019', 1], ['forearm_stretch_r_038', 'hand_r_041', -1]]) {
    const [x, y] = presentationDirection(forearm, side);
    const elevation = Math.atan2(y, Math.abs(x)) * 180 / Math.PI;
    assert.ok(elevation > 30 && elevation < 60, `forearm elevation ${elevation.toFixed(0)}deg`);
    assert.equal(Math.sign(x), side);
    // The hand tips back into an open palm instead of continuing the arm's
    // line, which read as pointing.
    assert.ok(presentationDirection(hand, side)[1] > y);
  }
  assert.deepEqual(presentationDirection('forearm_stretch_l_016', 1), presentationDirection('forearm_stretch_r_038', -1).map((value, axis) => axis === 0 ? -value : value));
});

test('the hand presents an exact spot inside the nearby card', () => {
  const card = { left: 600, right: 900, top: 300, bottom: 700 };
  const right = presentationNearDescription([0.4, 0.65], [card], 1000, 1000);
  const [x, y] = right.point;
  assert.ok(x * 1000 > card.left && x * 1000 < card.left + 50, 'just inside the near (left) edge');
  assert.ok(y * 1000 >= card.top + 120 && y * 1000 <= card.bottom - 120, 'within the card middle band');
  const left = presentationNearDescription([0.95, 0.65], [card], 1000, 1000);
  assert.ok(left.point[0] * 1000 < card.right && left.point[0] * 1000 > card.right - 50, 'just inside the right edge');
  assert.equal(presentationNearDescription([0.7, 0.65], [card], 1000, 1000).point, null);
});

test('the raised arm points straight along the line to the card and stays natural', () => {
  const angle = (a, b) => Math.acos(Math.min(1, a.reduce((sum, value, i) => sum + value * b[i], 0))) * 180 / Math.PI;
  for (const side of [1, -1]) {
    const [arm, forearm, hand] = side > 0 ? ['arm_stretch_l_013', 'forearm_stretch_l_016', 'hand_l_019'] : ['arm_stretch_r_036', 'forearm_stretch_r_038', 'hand_r_041'];
    for (const aim of [[side, 0, 0.1], [side * 0.8, 0.4, 0.2], [side * 0.9, -0.3, 0.1]]) {
      const length = Math.hypot(...aim), unit = aim.map(value => value / length);
      const reach = aimedPresentationDirection(forearm, side, unit);
      assert.ok(angle(reach, unit) < 6, `forearm points at the card (${angle(reach, unit).toFixed(1)}deg off)`);
      // Straight: upper arm, forearm and hand share one line.
      for (const bone of [arm, hand]) assert.ok(angle(aimedPresentationDirection(bone, side, unit), reach) < 1e-6, `${bone} is in line`);
    }
    // A card far above or across the body is reached within a natural range.
    const [x, y, z] = aimedPresentationDirection(forearm, side, [-side, 0.9, 0]);
    assert.equal(Math.sign(x), side);
    assert.ok(Math.atan2(y, Math.hypot(x, z)) * 180 / Math.PI <= 50.001);
    // The supporting arm keeps its resting pose.
    const other = side > 0 ? 'forearm_stretch_r_038' : 'forearm_stretch_l_016';
    assert.deepEqual(aimedPresentationDirection(other, side, [side, 0, 0]), presentationDirection(other, side));
  }
});
