// Bakes the guide's Mixamo FBX animations (assets/source/animations) into
// public/models/guide-motion.bin, read by src/components/guideMotion.js.
//
// Keeps the idle file's whole node hierarchy (its rest pose is the retarget
// reference) and, per clip, only the rotation tracks of the bones the guide
// follows (BONE_MAP): the guide copies world rotations of those bones alone,
// and their ancestors are themselves mapped. Meshes, position, scale and
// finger tracks never reach the screen. Run: node scripts/bake-guide-motion.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { BONE_MAP } from '../src/components/guideBones.js';
import { GUIDE_MOTION_MAGIC } from '../src/components/guideMotion.js';

const source = new URL('../assets/source/animations/', import.meta.url);
const output = new URL('../public/models/guide-motion.bin', import.meta.url);
const CLIPS = ['idle', 'flying', 'landing', 'sitting'];

export function loadSource(name) {
  const file = readFileSync(new URL(`${name}.fbx`, source));
  return new FBXLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '');
}

function bake() {
  const rig = loadSource('idle');
  const nodes = [];
  const index = new Map();
  const visit = (object, parent) => {
    if (object.isMesh) return;
    index.set(object, nodes.length);
    nodes.push({ name: object.name, parent, bone: !!object.isBone,
      position: object.position.toArray(), quaternion: object.quaternion.toArray(), scale: object.scale.toArray() });
    const at = index.get(object);
    for (const child of object.children) visit(child, at);
  };
  visit(rig, -1);
  const names = new Set(nodes.map(node => node.name));
  for (const bone of Object.keys(BONE_MAP)) if (!names.has(bone)) throw new Error(`Rig lacks ${bone}`);

  const chunks = [];
  const clips = CLIPS.map(name => {
    const clip = (name === 'idle' ? rig : loadSource(name)).animations[0];
    const tracks = clip.tracks.filter(track => {
      const [node, property] = track.name.split('.');
      return property === 'quaternion' && node in BONE_MAP;
    }).map(track => {
      chunks.push(track.times, track.values);
      return { name: track.name, type: 'quaternion', keys: track.times.length, size: track.getValueSize() };
    });
    if (tracks.length !== Object.keys(BONE_MAP).length) throw new Error(`${name} animates ${tracks.length} mapped bones`);
    return { name, duration: clip.duration, tracks };
  });

  const json = Buffer.from(JSON.stringify({ format: GUIDE_MOTION_MAGIC, nodes, clips }));
  const head = Math.ceil((4 + json.length) / 4) * 4;
  const body = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const bytes = Buffer.alloc(head + body, 0x20);
  bytes.writeUInt32LE(json.length, 0);
  json.copy(bytes, 4);
  let offset = head;
  for (const chunk of chunks) {
    Buffer.from(new Float32Array(chunk).buffer).copy(bytes, offset);
    offset += chunk.byteLength;
  }
  writeFileSync(output, bytes);
  console.log(`guide-motion.bin: ${nodes.length} nodes, ${clips.length} clips, ${bytes.length} bytes`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) bake();
