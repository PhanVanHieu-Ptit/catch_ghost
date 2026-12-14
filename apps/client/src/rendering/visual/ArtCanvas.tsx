import { useEffect, useMemo, type ComponentProps } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ACESFilmicToneMapping,
  Color,
  Mesh,
  MeshBasicMaterial,
  Vector2,
  WebGLRenderTarget,
  HalfFloatType,
  type Material,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { useVisuals, VisualContext } from './VisualContext';
import { palette } from '../../config/visual';

/** Only meshes explicitly tagged userData.bloom contribute; opaque geometry still occludes. */
function SelectiveBloom() {
  const { gl, scene, camera, size } = useThree();
  const pipeline = useMemo(() => {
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
  }, [gl, scene, camera]);
  useEffect(() => {
    pipeline.bloom.setPixelRatio(Math.min(gl.getPixelRatio(), 1));
    pipeline.final.setPixelRatio(gl.getPixelRatio());
    pipeline.bloom.setSize(size.width, size.height);
    pipeline.final.setSize(size.width, size.height);
  }, [pipeline, gl, size]);
  useEffect(
    () => () => {
      pipeline.bloom.dispose();
      pipeline.final.dispose();
      pipeline.glow.dispose();
      pipeline.combine.dispose();
      pipeline.output.dispose();
      pipeline.dark.dispose();
    },
    [pipeline],
  );
  useFrame((_, dt) => {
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
    pipeline.final.render(dt);
  }, 1);
  return null;
}
export function ArtCanvas({ children, ...props }: ComponentProps<typeof Canvas>) {
  const visuals = useVisuals();
  return (
    <Canvas
      {...props}
      shadows={visuals.budget.shadows}
      dpr={[1, visuals.budget.dpr]}
      gl={{
        antialias: visuals.quality !== 'low',
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
      }}
    >
      <VisualContext value={visuals}>
        {children}
        {visuals.budget.bloom && <SelectiveBloom />}
      </VisualContext>
    </Canvas>
  );
}
export function Atmosphere({
  far = 48,
  lights = true,
  reservedLights = 0,
}: {
  far?: number;
  lights?: boolean;
  reservedLights?: number;
}) {
  const { budget } = useVisuals();
  const pointCount = Math.max(0, budget.lights - reservedLights);
  return (
    <>
      <color attach="background" args={[palette.night]} />
      <fog attach="fog" args={[palette.night, far * 0.28, far]} />
      <hemisphereLight args={['#b8d5d0', '#28303e', 1.35]} />
      <directionalLight
        position={[3, 9, 4]}
        color="#ffdfaf"
        intensity={2.1}
        castShadow={budget.shadows}
        shadow-mapSize={[budget.shadowMap, budget.shadowMap]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-normalBias={0.04}
      />
      {lights && pointCount > 0 && (
        <pointLight position={[-2, 2.8, 1]} color={palette.brass} intensity={16} distance={11} />
      )}
      {lights && pointCount > 1 && (
        <pointLight position={[0, 2.6, -5]} color={palette.stable} intensity={12} distance={9} />
      )}
      {lights && pointCount > 2 && (
        <pointLight position={[0, 1.6, -9]} color={palette.resonance} intensity={6} distance={5} />
      )}
    </>
  );
}
