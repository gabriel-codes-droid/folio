import { clamp, smooth } from './journey.js';

export const PRESENTATION_CHAINS = {
  arm_stretch_l_013: 'forearm_stretch_l_016',
  forearm_stretch_l_016: 'hand_l_019',
  hand_l_019: 'middle1_l_021',
  arm_stretch_r_036: 'forearm_stretch_r_038',
  forearm_stretch_r_038: 'hand_r_041',
  hand_r_041: 'middle1_r_043',
};

// Which card the guide presents, how strongly, and the exact spot it presents
// (screen fractions): the card's near edge, a little inside, at the guide's
// height held to the card's middle band, so the open hand meets the card.
export function presentationNearDescription(guide, rectangles, width, height) {
  const x = guide[0] * width, y = (guide[1] - 0.12) * height;
  let best = { weight: 0, side: 1, point: null };
  for (const rect of rectangles) {
    if (rect.bottom <= 0 || rect.top >= height || (x >= rect.left - 12 && x <= rect.right + 12)) continue;
    const verticalGap = Math.max(rect.top - y, y - rect.bottom, 0);
    const horizontalGap = Math.max(rect.left - x, x - rect.right, 0);
    const weight = smooth(1 - clamp(verticalGap / (height * 0.22)))
      * smooth(1 - clamp(horizontalGap / (width * 0.55)));
    if (weight > best.weight) {
      const side = x < rect.left ? 1 : -1;
      const inset = Math.min(40, (rect.right - rect.left) * 0.12);
      const band = (rect.bottom - rect.top) * 0.3;
      const pointY = Math.min(Math.max(y, rect.top + band), rect.bottom - band);
      best = { weight, side, point: [(side > 0 ? rect.left + inset : rect.right - inset) / width, pointY / height] };
    }
  }
  return { ...best, weight: smooth((best.weight - 0.08) / 0.25) };
}

const normalize = vector => { const length = Math.hypot(...vector) || 1; return vector.map(value => value / length); };

// The body turns this far toward the card it presents (radians).
// Present fully or not at all: a partial weight blends the hovering clip's
// raised arms with the offering arm, which reads as a dab. Hysteresis keeps
// the choice steady while the guide drifts near the threshold.
export function presentationGoal(nearWeight, presentingNow) {
  return nearWeight > (presentingNow ? 0.12 : 0.3) ? 1 : 0;
}

export const PRESENTATION_TURN = Math.PI / 4;

// Is this bone on the arm that offers (the card's side)?
export const offersWith = (name, side) => (side > 0 ? name.includes('_l_') : name.includes('_r_'));

// The palm faces up on the offering forearm and hand.
export const palmUp = (name, side) => offersWith(name, side) && /^(forearm|hand)_/.test(name);

// A presenter's "here it is" offering, in character space (x toward the
// card's side when side > 0, y up, z forward). The offering arm keeps its
// elbow low by the body, the forearm reaches level out toward the card and
// the hand opens palm-up, tipped slightly back; the other arm hangs relaxed.
// `aim` (unit direction from the shoulder to the card) steers only where the
// forearm reaches, held in front of the body and toward the card's side.
export function offeringDirection(name, side, aim = null) {
  if (!offersWith(name, side)) {
    if (name.startsWith('arm_')) return normalize([-side * 0.17, -0.97, 0.1]);
    if (name.startsWith('forearm_')) return normalize([-side * 0.1, -0.92, 0.36]);
    return normalize([-side * 0.08, -0.95, 0.3]);
  }
  if (name.startsWith('arm_')) return normalize([side * 0.28, -0.88, 0.38]);
  let [x, , z] = aim ? normalize([aim[0], 0, aim[2]]) : normalize([side * 0.55, 0, 0.83]);
  x = side * Math.min(Math.max(side * x, 0.2), 0.94);
  z = Math.max(z, 0.35);
  [x, z] = normalize([x, z]);
  const forearm = normalize([x, 0.09, z]);
  if (name.startsWith('forearm_')) return forearm;
  return normalize([forearm[0], forearm[1] + 0.22, forearm[2]]);
}
