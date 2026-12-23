// The guide character: Mixamo's X Bot (as shipped in the three.js examples,
// examples/models/gltf/Xbot.glb), restyled as a gloss-black android with
// glowing seams. Everything the scene needs to know about its rig lives here,
// so another character only needs a new model file and this description.

const MIXAMO_BONES = [
  'Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase',
  'Spine', 'Spine1', 'Spine2',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'Neck', 'Head',
];

// Source (Mixamo) bones -> the character's bones. The keys are the bones baked
// into guide-motion.bin (scripts/bake-guide-motion.mjs); null would mean the
// character has no matching bone. X Bot is a Mixamo rig (GLTFLoader drops the
// ':' from 'mixamorig:Hips'), so every bone maps to itself.
export const BONE_MAP = Object.fromEntries(MIXAMO_BONES.map(name => [`mixamorig${name}`, `mixamorig${name}`]));

const bone = name => `mixamorig${name}`;

export const GUIDE_CHARACTER = {
  model: '/models/guide-xbot.glb',
  // World size of the character (it is 1.81 units tall from sole to head).
  scale: 1.15,
  // Props the guide never carries.
  hidden: [],
  // Feet to re-parent onto another bone on load (for rigs whose feet are
  // driven by IK from the root). Mixamo feet already hang from the legs.
  feetParents: {},
  feet: [bone('LeftFoot'), bone('RightFoot')],
  seat: bone('Hips'),
  // Held straight up while the guide hovers and presents (the flight clip
  // bows the torso and head forward).
  upright: [bone('Spine'), bone('Spine1'), bone('Spine2'), bone('Neck'), bone('Head')],
  // Leg bones folded flat for sitting on the moon.
  legs: {
    upper: [bone('LeftUpLeg'), bone('RightUpLeg')],
    lower: [bone('LeftLeg'), bone('RightLeg')],
    feet: [bone('LeftFoot'), bone('RightFoot')],
  },
  // Bones (and the child each points at) whose rest direction is turned onto
  // the source rig's T-pose before retargeting. X Bot is already in the same
  // T-pose, so this only removes small differences in limb angle.
  restAlign: {
    [bone('LeftArm')]: [bone('LeftForeArm'), bone('LeftArm'), bone('LeftForeArm')],
    [bone('LeftForeArm')]: [bone('LeftHand'), bone('LeftForeArm'), bone('LeftHand')],
    [bone('RightArm')]: [bone('RightForeArm'), bone('RightArm'), bone('RightForeArm')],
    [bone('RightForeArm')]: [bone('RightHand'), bone('RightForeArm'), bone('RightHand')],
  },
  // The presenting arm chain: each bone, the child it points at, its role and
  // side ('l' is the character's left, +x when it faces the camera).
  presentation: {
    [bone('LeftArm')]: { child: bone('LeftForeArm'), role: 'arm', side: 'l' },
    [bone('LeftForeArm')]: { child: bone('LeftHand'), role: 'forearm', side: 'l' },
    [bone('RightArm')]: { child: bone('RightForeArm'), role: 'arm', side: 'r' },
    [bone('RightForeArm')]: { child: bone('RightHand'), role: 'forearm', side: 'r' },
    [bone('LeftHand')]: { child: bone('LeftHandMiddle1'), role: 'hand', side: 'l' },
    [bone('RightHand')]: { child: bone('RightHandMiddle1'), role: 'hand', side: 'r' },
  },
  // Points that measure each hand's rest palm: knuckle, fingertip, thumb, pinky.
  palms: {
    l: [bone('LeftHandMiddle1'), bone('LeftHandMiddle3'), bone('LeftHandThumb2'), bone('LeftHandPinky2')],
    r: [bone('RightHandMiddle1'), bone('RightHandMiddle3'), bone('RightHandThumb2'), bone('RightHandPinky2')],
  },
  // Surface look, by material name (first match wins): gloss-black shell,
  // seams that glow the site's accent blue.
  materials: [
    { match: /Joints/, look: { color: '#0a0c0f', emissive: '#3fc6ff', emissiveIntensity: 2.2, metalness: 0.4, roughness: 0.4, envMapIntensity: 0.6 } },
    { match: /./, look: { color: '#1b1f24', metalness: 0.85, roughness: 0.32, envMapIntensity: 1 } },
  ],
};
