import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { LOD, type Group } from 'three';
import { ModelPipeline } from './ModelPipeline';
import { useVisuals } from './VisualContext';
/** Working GLB + external-buffer glTF ingestion with distance-based LOD and graceful procedural fallback. */
export function GltfFixture({ position }: { position: [number, number, number] }) {
  const group = useRef<Group>(null),
    { gl } = useThree(),
    { budget } = useVisuals();
  const lodRef = useRef<LOD>(null);
  const lodScale = useRef(budget.lod);
  useEffect(() => {
    lodScale.current = budget.lod;
    if (lodRef.current?.levels[1]) lodRef.current.levels[1].distance = 8 * budget.lod;
  }, [budget.lod]);
  useEffect(() => {
    const pipeline = new ModelPipeline(gl, import.meta.env.BASE_URL);
    const target = group.current;
    const lod = new LOD();
    lodRef.current = lod;
    if (target) for (const child of target.children) child.visible = true;
    let active = true;
    const base = `${import.meta.env.BASE_URL}assets/models/`;
    void Promise.resolve()
      .then(async () => {
        // StrictMode cleanup can cancel before network work starts.
        if (!active) return null;
        return Promise.all([
          pipeline.load(`${base}shift-lantern.glb`),
          pipeline.load(`${base}shift-lantern-low.gltf`),
        ]);
      })
      .then((models) => {
        if (!active || !models) return;
        const [high, low] = models;
        lod.addLevel(high.scene, 0);
        lod.addLevel(low.scene, 8 * lodScale.current);
        if (target) {
          for (const child of target.children) child.visible = false;
          target.add(lod);
        }
      })
      .catch(() => {
        /* Authored procedural shell stays visible on load or decode failure. */
      });
    return () => {
      active = false;
      target?.remove(lod);
      for (const child of [...lod.children]) lod.remove(child);
      lod.levels.length = 0;
      lodRef.current = null;
      pipeline.dispose();
    };
  }, [gl]);
  return (
    <group ref={group} position={position}>
      <mesh>
        <cylinderGeometry args={[0.22, 0.28, 0.65, 6]} />
        <meshStandardMaterial
          color="#dab06a"
          emissive="#856438"
          emissiveIntensity={0.3}
          flatShading
        />
      </mesh>
    </group>
  );
}
