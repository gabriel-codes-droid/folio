import { AnimationClip, Bone, FileLoader, Group, Loader, Object3D, QuaternionKeyframeTrack, VectorKeyframeTrack } from 'three';

// The guide's Mixamo rig and clips, baked from the source FBX files by
// scripts/bake-guide-motion.mjs into one small binary: a JSON descriptor and
// raw float32 keyframes. Decoding is a few typed-array views; parsing the
// four FBX files took ~0.8 s of main thread and 2.6 MB of downloads.
//
// Layout: uint32 descriptor length, descriptor JSON (UTF-8), padding to 4
// bytes, then for each track its times followed by its values (float32).
export const GUIDE_MOTION_MAGIC = 'guide-motion/1';

export function parseGuideMotion(buffer) {
  const view = new DataView(buffer);
  const length = view.getUint32(0, true);
  const descriptor = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
  if (descriptor.format !== GUIDE_MOTION_MAGIC) throw new Error('Unsupported guide motion data.');
  let offset = Math.ceil((4 + length) / 4) * 4;
  const floats = count => {
    // Copy out of the shared buffer: the download buffer is released later.
    const array = new Float32Array(buffer.slice(offset, offset + count * 4));
    offset += count * 4;
    return array;
  };
  const nodes = descriptor.nodes.map(({ name, bone, position, quaternion, scale }, index) => {
    const node = index === 0 ? new Group() : bone ? new Bone() : new Object3D();
    node.name = name;
    node.position.fromArray(position);
    node.quaternion.fromArray(quaternion);
    node.scale.fromArray(scale);
    return node;
  });
  descriptor.nodes.forEach(({ parent }, index) => { if (parent >= 0) nodes[parent].add(nodes[index]); });
  const clips = Object.fromEntries(descriptor.clips.map(({ name, duration, tracks }) => [name, new AnimationClip(name, duration,
    tracks.map(({ name: track, type, keys, size }) => {
      const times = floats(keys);
      const values = floats(keys * size);
      return type === 'quaternion' ? new QuaternionKeyframeTrack(track, times, values) : new VectorKeyframeTrack(track, times, values);
    }))]));
  if (offset !== buffer.byteLength) throw new Error('Guide motion data has an unexpected length.');
  return { rig: nodes[0], clips };
}

// For useLoader: reads through FileLoader, so prefetched buffers in
// THREE.Cache (see SpaceExperience) are used without a second request.
export class GuideMotionLoader extends Loader {
  load(url, onLoad, onProgress, onError) {
    new FileLoader(this.manager).setPath(this.path).setResponseType('arraybuffer').load(url, buffer => {
      try { onLoad(parseGuideMotion(buffer)); } catch (error) { onError?.(error); this.manager.itemError(url); }
    }, onProgress, onError);
  }
}
