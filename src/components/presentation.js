import { clamp, smooth } from './journey.js';

export const PRESENTATION_CHAINS = {
  arm_stretch_l_013: 'forearm_stretch_l_016',
  forearm_stretch_l_016: 'hand_l_019',
  hand_l_019: 'middle1_l_021',
  arm_stretch_r_036: 'forearm_stretch_r_038',
  forearm_stretch_r_038: 'hand_r_041',
  hand_r_041: 'middle1_r_043',
};

// A "here it is" presenting gesture: both arms reach toward the description.
// The far arm extends out at about shoulder height with a soft elbow (forearm
// angled up-and-out, never vertical), the near arm rests by the body with its
// forearm level. Mirrored in character space rather than reusing unlike local
// bone axes.
export function presentationDirection(name, side) {
  const raised = side > 0 ? name.includes('_l_') : name.includes('_r_');
  // Hands tip back from the forearm (open palm, "here it is"); a hand that
  // continues the arm's line reads as pointing instead of presenting.
  if (name.startsWith('arm_')) return raised ? [side * 0.8, 0.12, 0.4] : [side * 0.6, -0.68, 0.42];
  if (name.startsWith('forearm_')) return raised ? [side * 0.62, 0.62, 0.35] : [side * 0.92, 0.22, 0.32];
  return raised ? [side * 0.35, 0.85, 0.25] : [side * 0.78, 0.55, 0.2];
}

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

// The raised arm pointing at an exact spot. `aim` is the unit direction from
// the raised shoulder to the card, in character space. It is held to a
// natural range (toward the card's side, between 40 degrees below and 50
// above level). Upper arm, forearm and hand all lie on that one line: a
// straight arm pointing at the card, no bent elbow or tipped wrist. The
// supporting arm keeps its resting pose.
export function aimedPresentationDirection(name, side, aim) {
  const raised = side > 0 ? name.includes('_l_') : name.includes('_r_');
  if (!raised || !aim) return presentationDirection(name, side);
  let [x, y, z] = normalize(aim);
  x = side * Math.max(side * x, 0.35);
  z = Math.max(z, 0.05);
  const level = Math.hypot(x, z);
  const elevation = Math.min(Math.max(Math.atan2(y, level), -40 * Math.PI / 180), 50 * Math.PI / 180);
  return normalize([x, Math.tan(elevation) * level, z]);
}
