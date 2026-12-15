import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  Color,
  Mesh,
  MeshBasicMaterial,
  Vector2,
  WebGLRenderTarget,
  HalfFloatType,
  type Material,
  type WebGLRenderer,
  type Scene,
  type Camera,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
/** The bloom pass has already updated shadows for the same scene transforms. */
function renderFinal(renderer: WebGLRenderer, composer: EffectComposer, delta: number) {
  const previous = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  try {
    composer.render(delta);
  } finally {
    renderer.shadowMap.autoUpdate = previous;
  }
}
function createPipeline(gl: WebGLRenderer, scene: Scene, camera: Camera) {
  const bloom = new EffectComposer(gl);
  bloom.renderToScreen = false;
  const render = new RenderPass(scene, camera);
  const glow = new UnrealBloomPass(new Vector2(1, 1), 0.45, 0.45, 0.7);
  bloom.addPass(render);
  bloom.addPass(glow);
  const target = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    samples: Math.min(4, gl.capabilities.maxSamples),
  });
  const final = new EffectComposer(gl, target);
  const base = new RenderPass(scene, camera);
  const combine = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, bloomTexture: { value: bloom.renderTarget2.texture } },
    vertexShader:
      'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform sampler2D tDiffuse; uniform sampler2D bloomTexture; varying vec2 vUv; void main(){gl_FragColor=texture2D(tDiffuse,vUv)+texture2D(bloomTexture,vUv);}',
  });
  const output = new OutputPass();
  final.addPass(base);
  final.addPass(combine);
  final.addPass(output);
  return {
    bloom,
    final,
    render,
    base,
    glow,
    combine,
    output,
    dark: new MeshBasicMaterial({ color: 0 }),
    saved: new Map<Mesh, Material | Material[]>(),
    black: new Color(0),
  };
}
/** Each effect setup owns its composers, including StrictMode's setup/cleanup replay. */
export default function SelectiveBloom() {
  const { gl, scene, camera, size, viewport } = useThree();
  const owner = useRef<ReturnType<typeof createPipeline> | null>(null);
  useEffect(() => {
    const pipeline = createPipeline(gl, scene, camera);
    owner.current = pipeline;
    return () => {
      owner.current = null;
      pipeline.bloom.dispose();
      pipeline.final.dispose();
      pipeline.glow.dispose();
      pipeline.glow.materialHighPassFilter.dispose();
      pipeline.combine.dispose();
      pipeline.output.dispose();
      pipeline.dark.dispose();
    };
  }, [gl, scene, camera]);

  useEffect(() => {
    const pipeline = owner.current;
    if (!pipeline) return;
    pipeline.bloom.setPixelRatio(Math.min(gl.getPixelRatio(), 1));
    pipeline.final.setPixelRatio(gl.getPixelRatio());
    pipeline.bloom.setSize(size.width, size.height);
    pipeline.final.setSize(size.width, size.height);
  }, [gl, scene, camera, size, viewport.dpr]);
  useFrame((_, dt) => {
    const pipeline = owner.current;
    if (!pipeline) {
      gl.render(scene, camera);
      return;
    }
    const background = scene.background;
    try {
      scene.background = pipeline.black;
      scene.traverse((object) => {
        if (object instanceof Mesh && !object.userData.bloom) {
          pipeline.saved.set(object, object.material);
          object.material = pipeline.dark;
        }
      });
      pipeline.bloom.render(dt);
    } finally {
      scene.background = background;
      for (const [mesh, material] of pipeline.saved) mesh.material = material;
      pipeline.saved.clear();
    }
    renderFinal(gl, pipeline.final, dt);
  }, 1);
  return null;
}
