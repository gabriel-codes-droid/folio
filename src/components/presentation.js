import { clamp, smooth } from './journey.js';

import { GUIDE_CHARACTER } from './guideBones.js';

// The presenting arm chain of the guide (see guideBones.js): bone name ->
// { child, role: 'arm' | 'forearm' | 'hand', side: 'l' | 'r' }.
export const PRESENTATION_CHAINS = GUIDE_CHARACTER.presentation;

// Which card the guide presents, how strongly, and the exact spot it presents
// (screen fractions). Beside a card: its near edge, a little inside, at the
// guide's height held to the card's middle band, so the open hand meets the
// card. Above a card (standing over it): just inside its top edge, on the
// side of its middle, so the guide points down at it. A card the guide stands
// in front of is never presented through.
export function presentationNearDescription(guide, rectangles, width, height) {
  const x = guide[0] * width, y = (guide[1] - 0.12) * height;
  let best = { weight: 0, side: 1, point: null };
  for (const rect of rectangles) {
    if (rect.bottom <= 0 || rect.top >= height) continue;
    const over = x >= rect.left - 12 && x <= rect.right + 12;
    if (over) {
      // Over the card: only when the guide is above it, never inside it.
      if (y >= rect.top) continue;
      const weight = smooth(1 - clamp((rect.top - y) / (height * 0.22)));
      if (weight > best.weight) {
        const middle = (rect.left + rect.right) / 2;
        const side = middle >= x ? 1 : -1;
        const inset = Math.min(40, (rect.right - rect.left) * 0.12);
        const reach = Math.min(Math.max(x + side * width * 0.04, rect.left + inset), rect.right - inset);
        best = { weight, side, point: [reach / width, (rect.top + Math.min(36, (rect.bottom - rect.top) * 0.15)) / height] };
      }
      continue;
    }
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


// Is this bone (a chain entry: { role, side }) on the arm that offers, the
// one on the card's side?
export const offersWith = (bone, side) => bone.side === (side > 0 ? 'l' : 'r');

// The palm faces up on the offering forearm and hand.
export const palmUp = (bone, side) => offersWith(bone, side) && (bone.role === 'forearm' || bone.role === 'hand');

const DEG = Math.PI / 180;
const fromElevation = (x, z, degrees) => [x * Math.cos(degrees * DEG), Math.sin(degrees * DEG), z * Math.cos(degrees * DEG)];
const mix = (a, b, t) => normalize(a.map((value, i) => value + (b[i] - value) * t));

const aimElevation = aim => Math.asin(Math.max(-1, Math.min(1, normalize(aim)[1]))) / DEG;

// How far the card sits above the shoulder, as a 0..1 "raise": 0 for a card
// at or below shoulder height, 1 once it is about 45 degrees up.
export function presentationRaise(aim) {
  return aim ? smooth((aimElevation(aim) - 10) / 35) : 0;
}

// How far the card sits below the shoulder, as a 0..1 "dip": 0 for a card
// near shoulder height, 1 once it is about 50 degrees down (the guide is
// standing over it).
export function presentationDip(aim) {
  return aim ? smooth((-aimElevation(aim) - 15) / 35) : 0;
}

// How much each palm turns up (0..1): fully on the offering forearm and hand;
// on the other hand only as it opens into the low welcoming gesture.
export function palmOpen(bone, side, aim = null) {
  if (bone.role !== 'forearm' && bone.role !== 'hand') return 0;
  return offersWith(bone, side) ? 1 : presentationRaise(aim);
}

// A presenter's "here it is" gesture, in character space (x toward the
// card's side when side > 0, y up, z forward), always standing upright.
// For a card at shoulder height, the offering arm reaches out toward it
// below the shoulder, elbow softly bent, forearm level and hand open palm-up,
// tipped slightly back, while the other arm hangs relaxed. For a card above,
// the upper arm lifts to about level and the forearm and open hand rise
// toward it, while the other hand opens low and palm-up at its own side: the
// two-handed "look up there" of a presenter. For a card below (the guide
// stands over it), the forearm and hand point down at it in one line.
// `aim` (unit direction from the shoulder to the card) steers the heading,
// the raise and the dip.
export function offeringDirection(bone, side, aim = null) {
  const raise = presentationRaise(aim), dip = presentationDip(aim);
  if (!offersWith(bone, side)) {
    const relaxed = { arm: [-side * 0.17, -0.97, 0.1], forearm: [-side * 0.1, -0.92, 0.36], hand: [-side * 0.08, -0.95, 0.3] };
    const welcoming = { arm: [-side * 0.38, -0.88, 0.28], forearm: [-side * 0.5, -0.3, 0.81], hand: [-side * 0.5, -0.15, 0.85] };
    const role = relaxed[bone.role] ? bone.role : 'hand';
    return mix(relaxed[role], welcoming[role], raise);
  }
  let [x, , z] = aim ? normalize([aim[0], 0, aim[2]]) : normalize([side * 0.55, 0, 0.83]);
  x = side * Math.min(Math.max(side * x, 0.2), 0.94);
  z = Math.max(z, 0.35);
  [x, z] = normalize([x, z]);
  const forearmElevation = 5 + 55 * raise - 50 * dip;
  if (bone.role === 'arm') return fromElevation(x, z, -30 + 40 * raise + 12 * dip);
  if (bone.role === 'forearm') return fromElevation(x, z, forearmElevation);
  return fromElevation(x, z, forearmElevation + 13 * (1 - dip));
}
