import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Object3D, type InstancedMesh } from 'three';
export interface InstanceTransform {
  position: readonly [number, number, number];
  scale?: readonly [number, number, number];
  rotation?: readonly [number, number, number];
}
/** Scene-owned resources, bounded per cluster so culling never spans the whole map. */
export function StaticInstances({
  transforms,
  children,
  castShadow = false,
  receiveShadow = false,
}: {
  transforms: readonly InstanceTransform[];
  children: ReactNode;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const target = mesh.current;
    if (!target) return;
    const dummy = new Object3D();
    transforms.forEach((transform, i) => {
      dummy.position.set(...transform.position);
      dummy.scale.set(...(transform.scale ?? [1, 1, 1]));
      dummy.rotation.set(...(transform.rotation ?? [0, 0, 0]));
      dummy.updateMatrix();
      target.setMatrixAt(i, dummy.matrix);
    });
    target.instanceMatrix.needsUpdate = true;
    target.computeBoundingSphere();
  }, [transforms]);
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, transforms.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    >
      {children}
    </instancedMesh>
  );
}
