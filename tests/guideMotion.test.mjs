import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AnimationMixer, Quaternion } from 'three';
import { loadSource } from '../scripts/bake-guide-motion.mjs';
import { parseGuideMotion } from '../src/components/guideMotion.js';
import { BONE_MAP } from '../src/components/guideBones.js';

const file = readFileSync(new URL('../public/models/guide-motion.bin', import.meta.url));
const loadBaked = () => parseGuideMotion(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));

// The guide reads only world rotations of mapped bones (rest pose and
// animated). The baked pack must reproduce those of the source FBX exactly.
test('baked guide motion matches the source FBX rig and clips', () => {
  const worlds = rig => Object.keys(BONE_MAP).map(name => {
    const bone = rig.getObjectByName(name);
    assert.ok(bone?.isBone, `${name} must be a bone`);
    return bone.getWorldQuaternion(new Quaternion());
  });
  // Component difference, sign-aligned: angleTo's acos is ill-conditioned
  // near identity and reports ~1e-4 rad for bit-identical bone rotations.
  let worst = 0;
  const difference = (a, b) => { const sign = Math.sign(a.dot(b)) || 1;
    return Math.max(...a.toArray().map((value, i) => Math.abs(value - sign * b.toArray()[i]))); };
  const compare = (label, expected, actual) => expected.forEach((q, i) => {
    const d = difference(q, actual[i]);
    worst = Math.max(worst, d);
    assert.ok(d < 1e-6, `${label}: ${Object.keys(BONE_MAP)[i]} differs by ${d}`);
  });
  const rest = loadSource('idle'), restBaked = loadBaked();
  rest.updateMatrixWorld(true);
  restBaked.rig.updateMatrixWorld(true);
  compare('rest pose', worlds(rest), worlds(restBaked.rig));

  // A fresh rig per clip on both sides: a stopped action leaves its rig as
  // it last posed it, which would compare one clip against another's state.
  for (const name of ['idle', 'flying', 'landing', 'sitting']) {
    const sourceRig = loadSource('idle'), motion = loadBaked();
    const sourceClip = (name === 'idle' ? sourceRig : loadSource(name)).animations[0];
    const bakedClip = motion.clips[name];
    assert.equal(bakedClip.duration, sourceClip.duration, `${name} duration`);
    const sourceMixer = new AnimationMixer(sourceRig), bakedMixer = new AnimationMixer(motion.rig);
    const sourceAction = sourceMixer.clipAction(sourceClip).play(), bakedAction = bakedMixer.clipAction(bakedClip).play();
    for (let step = 0; step <= 24; step++) {
      sourceAction.time = bakedAction.time = sourceClip.duration * step / 24 * 0.999;
      sourceMixer.update(0); bakedMixer.update(0);
      sourceRig.updateMatrixWorld(true); motion.rig.updateMatrixWorld(true);
      compare(`${name} @${step}/24`, worlds(sourceRig), worlds(motion.rig));
    }
    sourceMixer.stopAllAction(); bakedMixer.stopAllAction();
  }
  console.log(`worst quaternion component difference: ${worst.toExponential(2)}`);
});
