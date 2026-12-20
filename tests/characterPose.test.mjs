import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AnimationMixer, Quaternion, Vector3, Euler } from 'three';
import { parseGuideMotion } from '../src/components/guideMotion.js';
import { sampleCharacterPose } from '../src/components/characterPose.js';

test('real guide poses hold when stopped and retrace on reverse scroll', () => {
  const file = readFileSync(new URL('../public/models/guide-motion.bin', import.meta.url));
  const { rig, clips } = parseGuideMotion(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  const hips = rig.getObjectByName('mixamorigHips');
  const restHips = hips.getWorldQuaternion(new Quaternion());
  const mixer = new AnimationMixer(rig);
  const flight = clips.flying;
  const actions = { hovering: mixer.clipAction(flight.clone()), presenting: mixer.clipAction(clips.idle), flying: mixer.clipAction(flight), landing: mixer.clipAction(clips.landing), seated: mixer.clipAction(clips.sitting) };
  const bones = [];
  rig.traverse(object => { if (object.isBone) bones.push(object); });
  const sample = progress => {
    sampleCharacterPose(actions, progress); mixer.update(1 / 60);
    return bones.map(bone => bone.quaternion.clone().normalize());
  };
  const timeline = [0, 0.52, 0.58, 0.68, 0.72, 0.80, 0.84, 1];
  const forward = timeline.map(sample);
  for (let i = 0; i < 5; i++) sample(1).forEach((q, j) => assert.ok(q.angleTo(forward.at(-1)[j]) < 1e-6));
  for (let i = timeline.length - 1; i >= 0; i--) sample(timeline[i]).forEach((q, j) => assert.ok(q.angleTo(forward[i][j]) < 1e-6));
  sampleCharacterPose(actions, 0, 0.1); mixer.update(1 / 60);
  const early = bones.map(bone => bone.quaternion.clone().normalize());
  sampleCharacterPose(actions, 0, 0.6); mixer.update(1 / 60);
  assert.ok(bones.some((bone, i) => bone.quaternion.clone().normalize().angleTo(early[i]) > 0.005), 'The upright guide must remain animated');
  const correctedUp = new Vector3(0, 1, 0)
    .applyQuaternion(hips.getWorldQuaternion(new Quaternion()).multiply(restHips.invert()))
    .applyQuaternion(new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)));
  assert.ok(correctedUp.y > 0.98, 'The flying guide must be vertical, not prone');
  mixer.stopAllAction(); mixer.uncacheRoot(rig);
});

test('the hovering and presenting guide stands upright at every blend', async () => {
  const { uprightPitch } = await import('../src/components/characterPose.js');
  const file = readFileSync(new URL('../public/models/guide-motion.bin', import.meta.url));
  const { rig, clips } = parseGuideMotion(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  const hips = rig.getObjectByName('mixamorigHips'), head = rig.getObjectByName('mixamorigHead');
  const spine = () => { rig.updateMatrixWorld(true);
    return head.getWorldPosition(new Vector3()).sub(hips.getWorldPosition(new Vector3())).normalize(); };
  const rest = spine();
  assert.ok(rest.y > 0.99, 'The rest pose must be upright');
  const mixer = new AnimationMixer(rig);
  const actions = { hovering: mixer.clipAction(clips.flying.clone()), presenting: mixer.clipAction(clips.idle), flying: mixer.clipAction(clips.flying), landing: mixer.clipAction(clips.landing), seated: mixer.clipAction(clips.sitting) };
  for (const hoverTime of [0, 0.25, 0.5, 0.75]) for (const weight of [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1]) {
    sampleCharacterPose(actions, 0, hoverTime, weight); mixer.update(1 / 60);
    const current = spine();
    const upright = current.clone().applyQuaternion(new Quaternion().setFromEuler(new Euler(uprightPitch(current, rest), 0, 0)));
    assert.ok(upright.angleTo(rest) < 3 * Math.PI / 180, `Guide leans ${(upright.angleTo(rest) * 180 / Math.PI).toFixed(1)} degrees at weight ${weight}`);
  }
  mixer.stopAllAction(); mixer.uncacheRoot(rig);
});
