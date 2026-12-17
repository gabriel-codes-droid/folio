import { use, useLayoutEffect } from 'react';
import { useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

const URL = '/models/night-sky.hdr';
const prefiltered = new WeakMap();
const flatCamera = new THREE.OrthographicCamera();

// The renderer would prefilter (PMREM) the environment inside its first
// compile and wait synchronously for the filter shaders: measured ~1.4 s of
// frozen page, all of it shader link time. Here the same shaders compile in
// parallel off the main thread first, so the filter itself runs in a few ms.
async function prefilter(gl, texture) {
  const generator = new THREE.PMREMGenerator(gl);
  try {
    // Same size and materials fromEquirectangular will use (private API,
    // three r185); if they change, fall through to the plain blocking path.
    generator._setSize(texture.image.width / 4);
    generator._allocateTargets().dispose();
    generator.compileEquirectangularShader();
    const materials = [generator._equirectMaterial, generator._ggxMaterial];
    if (materials.every(material => material?.isMaterial)) {
      const previous = gl.getRenderTarget();
      let compiled;
      try {
        // Match the target PMREM renders into (linear, no tone mapping).
        gl.setRenderTarget(generator._pingPongRenderTarget);
        // The stand-in mesh needs a position attribute: it is part of the
        // program key, and without it the filter compiles a second program.
        const geometry = new THREE.BufferGeometry()
          .setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
        compiled = Promise.all(materials.map(material =>
          gl.compileAsync(new THREE.Mesh(geometry, material), flatCamera)));
      } finally {
        gl.setRenderTarget(previous);
      }
      await compiled;
    }
  } catch (error) {
    console.warn('Environment shaders could not precompile; filtering directly.', error);
  }
  const target = generator.fromEquirectangular(texture);
  generator.dispose();
  return target.texture;
}

export default function NightSkyEnvironment() {
  const { gl, scene } = useThree();
  const hdr = useLoader(HDRLoader, URL);
  if (!prefiltered.has(hdr)) prefiltered.set(hdr, prefilter(gl, hdr));
  const environment = use(prefiltered.get(hdr));
  useLayoutEffect(() => {
    const previous = scene.environment;
    scene.environment = environment;
    return () => { scene.environment = previous; };
  }, [scene, environment]);
  return null;
}
