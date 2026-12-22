// The guide character: a CC0 astronaut from Quaternius's Ultimate Space Kit
// (opengameart.org/content/ultimate-space-kit-by-quaternius). Everything the
// scene needs to know about its rig lives here, so another character only
// needs a new model file and this description.

// Source (Mixamo) bones -> the astronaut's bones. The keys are the bones baked
// into guide-motion.bin (scripts/bake-guide-motion.mjs); null means the
// astronaut has no matching bone and that source bone is ignored.
export const BONE_MAP = {
  mixamorigHips: 'Hips',
  mixamorigLeftUpLeg: 'UpperLeg.L', mixamorigLeftLeg: 'LowerLeg.L',
  mixamorigLeftFoot: 'Foot.L', mixamorigLeftToeBase: null,
  mixamorigRightUpLeg: 'UpperLeg.R', mixamorigRightLeg: 'LowerLeg.R',
  mixamorigRightFoot: 'Foot.R', mixamorigRightToeBase: null,
  mixamorigSpine: 'Abdomen', mixamorigSpine1: 'Torso', mixamorigSpine2: null,
  mixamorigLeftShoulder: 'Shoulder.L', mixamorigLeftArm: 'UpperArm.L',
  mixamorigLeftForeArm: 'LowerArm.L', mixamorigLeftHand: null,
  mixamorigRightShoulder: 'Shoulder.R', mixamorigRightArm: 'UpperArm.R',
  mixamorigRightForeArm: 'LowerArm.R', mixamorigRightHand: null,
  mixamorigNeck: 'Neck', mixamorigHead: 'Head',
};

export const GUIDE_CHARACTER = {
  model: '/models/guide-astronaut.glb',
  // World size of the character (it is about 2.4 units tall from sole to helmet).
  scale: 0.66,
  // Props the guide never carries.
  hidden: ['Pistol'],
  // The rig drives its feet by IK from the root; the guide moves them with the
  // lower legs instead, so they are re-parented there on load.
  feetParents: { 'Foot.L': 'LowerLeg.L', 'Foot.R': 'LowerLeg.R' },
  feet: ['Foot.L', 'Foot.R'],
  seat: 'Hips',
  neck: ['Neck', 'Head'],
  // Bones (and the child each points at) whose rest direction is turned onto
  // the source rig's T-pose before retargeting: the astronaut is modelled in
  // an A-pose, which would otherwise carry into every animation.
  restAlign: {
    'UpperArm.L': ['LowerArm.L', 'mixamorigLeftArm', 'mixamorigLeftForeArm'],
    'LowerArm.L': ['Middle1.L', 'mixamorigLeftForeArm', 'mixamorigLeftHand'],
    'UpperArm.R': ['LowerArm.R', 'mixamorigRightArm', 'mixamorigRightForeArm'],
    'LowerArm.R': ['Middle1.R', 'mixamorigRightForeArm', 'mixamorigRightHand'],
    'UpperLeg.L': ['LowerLeg.L', 'mixamorigLeftUpLeg', 'mixamorigLeftLeg'],
    'LowerLeg.L': ['Foot.L', 'mixamorigLeftLeg', 'mixamorigLeftFoot'],
    'UpperLeg.R': ['LowerLeg.R', 'mixamorigRightUpLeg', 'mixamorigRightLeg'],
    'LowerLeg.R': ['Foot.R', 'mixamorigRightLeg', 'mixamorigRightFoot'],
  },
  // The presenting arm chain: each bone, the child it points at, its role and
  // side ('l' is the character's left, +x when it faces the camera).
  presentation: {
    'UpperArm.L': { child: 'LowerArm.L', role: 'arm', side: 'l' },
    'LowerArm.L': { child: 'Middle1.L', role: 'forearm', side: 'l' },
    'UpperArm.R': { child: 'LowerArm.R', role: 'arm', side: 'r' },
    'LowerArm.R': { child: 'Middle1.R', role: 'forearm', side: 'r' },
  },
  // Points that measure each glove's rest palm: knuckle, fingertip, thumb, pinky.
  palms: {
    l: ['Middle1.L', 'Middle3.L', 'Thumb2.L', 'Pinky2.L'],
    r: ['Middle1.R', 'Middle3.R', 'Thumb2.R', 'Pinky2.R'],
  },
};
