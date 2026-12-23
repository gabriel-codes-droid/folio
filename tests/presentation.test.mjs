import test from 'node:test';
import assert from 'node:assert/strict';
import { presentationGoal, presentationNearDescription, offeringDirection, palmOpen, presentationRaise, presentationDip, PRESENTATION_TURN } from '../src/components/presentation.js';

test('presenting points toward nearby copy, never through an occupied card', () => {
  const copy = [{ left: 600, right: 900, top: 300, bottom: 700 }];
  assert.ok(presentationNearDescription([0.4, 0.65], copy, 1000, 1000).weight > 0.5);
  assert.equal(presentationNearDescription([0.4, 0.65], copy, 1000, 1000).side, 1);
  assert.equal(presentationNearDescription([0.95, 0.65], copy, 1000, 1000).side, -1);
  assert.equal(presentationNearDescription([0.7, 0.65], copy, 1000, 1000).weight, 0, 'never through a card it stands in front of');
  assert.equal(presentationNearDescription([0.4, 0.65], [{ ...copy[0], top: 1100, bottom: 1400 }], 1000, 1000).weight, 0);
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

test('standing over a card, the guide points down at its top', () => {
  const card = { left: 600, right: 900, top: 300, bottom: 700 };
  for (const x of [0.65, 0.85]) {
    const over = presentationNearDescription([x, 0.36], [card], 1000, 1000);
    assert.ok(over.weight > 0.9, 'presents the card below');
    assert.equal(over.side, x < 0.75 ? 1 : -1, 'with the arm toward the card middle');
    const [px, py] = over.point;
    assert.ok(px * 1000 > card.left && px * 1000 < card.right, 'within the card');
    assert.ok(py * 1000 > card.top && py * 1000 < card.top + 50, 'just inside the top edge');
    assert.ok(py * 1000 > (0.36 - 0.12) * 1000, 'below the guide');
  }
  assert.equal(presentationNearDescription([0.75, 0.05], [card], 1000, 1000).weight, 0, 'too far above');
});

test('the guide offers the card like a presenter, not a pointing or dabbing arm', () => {
  const elevation = ([x, y, z]) => Math.atan2(y, Math.hypot(x, z)) * 180 / Math.PI;
  const angle = (a, b) => Math.acos(Math.min(1, a.reduce((sum, value, i) => sum + value * b[i], 0))) * 180 / Math.PI;
  assert.equal(PRESENTATION_TURN, Math.PI / 4, 'turns 45 degrees toward the card');
  for (const side of [1, -1]) {
    const s = side > 0 ? 'l' : 'r', o = side > 0 ? 'r' : 'l';
    const [arm, forearm, hand] = ['arm', 'forearm', 'hand'].map(role => ({ role, side: s }));
    const [otherArm, otherForearm, otherHand] = ['arm', 'forearm', 'hand'].map(role => ({ role, side: o }));
    for (const aim of [null, [side, 0, 0.3], [side * 0.6, 0.7, 0.4], [-side, 0.9, 0], [side * 0.7, 0.3, 0.6], [side * 0.8, -0.2, 0.5]]) {
      const upper = offeringDirection(arm, side, aim), reach = offeringDirection(forearm, side, aim), palm = offeringDirection(hand, side, aim);
      // Toward the card's side and in front; the upper arm never above level.
      for (const v of [upper, reach, palm]) { assert.equal(Math.sign(v[0]), side); assert.ok(v[2] / Math.hypot(v[0], v[2]) > 0.3, 'heads in front of the body'); }
      assert.ok(elevation(upper) <= 11 && elevation(upper) >= -31, `upper arm ${elevation(upper).toFixed(0)}deg`);
      // A softly bent elbow (not one stiff line), and the open hand tips back
      // in line with the forearm: never a limp wrist.
      assert.ok(angle(upper, reach) > 20 && angle(upper, reach) < 60, `elbow bends ${angle(upper, reach).toFixed(0)}deg`);
      assert.ok(elevation(palm) > elevation(reach) && angle(reach, palm) < 20, 'wrist tips back, in line');
      assert.equal(palmOpen(forearm, side, aim), 1);
      assert.equal(palmOpen(hand, side, aim), 1);
      assert.equal(palmOpen(arm, side, aim), 0);
    }
    // A card at shoulder height: forearm level, the other arm hangs relaxed.
    const level = [side, 0, 0.3];
    assert.ok(Math.abs(elevation(offeringDirection(forearm, side, level))) < 10, 'forearm level');
    const relaxed = offeringDirection(otherArm, side, level);
    assert.ok(elevation(relaxed) < -70 && Math.sign(relaxed[0]) === -side, 'other arm relaxed by its side');
    assert.equal(palmOpen(otherForearm, side, level), 0);
    // A card above: the forearm rises toward it and the other hand opens low.
    const above = [side * 0.6, 0.7, 0.4];
    assert.ok(presentationRaise(above) > 0.8);
    assert.ok(elevation(offeringDirection(forearm, side, above)) > 45, 'forearm rises to the card');
    const open = offeringDirection(otherForearm, side, above);
    assert.ok(elevation(open) < -5 && elevation(open) > -40 && Math.sign(open[0]) === -side && open[2] > 0.5, 'other hand opens low and forward');
    assert.ok(palmOpen(otherHand, side, above) > 0.8);
    // A card below (the guide stands over it): forearm and hand point down
    // at it in one line, the upper arm still below the shoulder.
    const below = [side * 0.2, -0.8, 0.6];
    assert.ok(presentationDip(below) > 0.8 && presentationRaise(below) === 0);
    const [downArm, down, downHand] = [arm, forearm, hand].map(bone => offeringDirection(bone, side, below));
    assert.ok(elevation(down) < -35, `forearm points down (${elevation(down).toFixed(0)}deg)`);
    assert.ok(angle(down, downHand) < 5, 'hand in line with the forearm');
    assert.ok(elevation(downArm) < 0 && Math.sign(downArm[0]) === side && Math.sign(down[0]) === side);
    assert.equal(palmOpen(otherForearm, side, below), 0, 'other arm stays relaxed');
    // The raise grows smoothly with the card's height: no sudden jumps.
    let last = 0;
    for (let y = -1; y <= 1; y += 0.02) {
      const r = presentationRaise([side * 0.7, y, 0.6]);
      assert.ok(r >= last - 1e-9 && r - last < 0.12, 'smooth raise'); last = r;
    }
  }
});

test('the guide presents fully or not at all, so arms never blend into a dab', () => {
  assert.equal(presentationGoal(0, false), 0);
  assert.equal(presentationGoal(0.2, false), 0);
  assert.equal(presentationGoal(0.45, false), 1);
  assert.equal(presentationGoal(0.2, true), 1);
  assert.equal(presentationGoal(0.05, true), 0);
  for (let w = 0; w <= 1; w += 0.01) assert.ok([0, 1].includes(presentationGoal(w, w > 0.5)));
});

test('the guide character describes a full presenting arm on each side', async () => {
  const { PRESENTATION_CHAINS } = await import('../src/components/presentation.js');
  for (const side of ['l', 'r']) {
    const roles = Object.values(PRESENTATION_CHAINS).filter(bone => bone.side === side).map(bone => bone.role);
    assert.ok(roles.includes('arm') && roles.includes('forearm') && roles.includes('hand'), `${side} arm, forearm and hand present`);
  }
});
