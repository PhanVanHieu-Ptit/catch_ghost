import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ArtifactDefinition, ArtifactInstance } from '@da-hanh/shared';
import type { ArtifactEffect } from '@da-hanh/game-core';
import type { Mesh, PointLight } from 'three';

export interface ArtifactVisualState {
  readonly instance: ArtifactInstance;
  readonly definition: ArtifactDefinition;
  readonly effects: ReadonlyMap<string, ArtifactEffect>;
}
/** Illusions are presentation-only, never entities, loot, evidence or raycast targets. */
export function ArtifactEffects({ state }: { state: ArtifactVisualState }) {
  const light = useRef<PointLight>(null),
    decoys = useRef(new Map<number, Mesh>());
  useFrame((_frame, delta) => {
    let glow;
    for (const effect of state.effects.values())
      if (effect.behavior.type === 'light') {
        glow = effect;
        break;
      }
    if (light.current) {
      light.current.position.copy(state.instance.position);
      const target = glow?.behavior.type === 'light' ? glow.behavior.intensity : 0;
      light.current.intensity += (target - light.current.intensity) * Math.min(1, delta * 3);
      if (glow?.behavior.type === 'light') {
        light.current.color.set(glow.behavior.color);
        light.current.distance = glow.behavior.radius;
      }
    }
    let index = 0;
    for (const effect of state.effects.values()) {
      if (effect.behavior.type !== 'illusion') continue;
      for (const point of effect.points) {
        const mesh = decoys.current.get(index++);
        if (mesh) {
          mesh.visible = true;
          mesh.position.copy(point);
        }
      }
    }
    for (const [i, mesh] of decoys.current) if (i >= index) mesh.visible = false;
  });
  return (
    <>
      <pointLight ref={light} intensity={0} />
      {Array.from({ length: 8 }, (_, i) => (
        <mesh
          key={i}
          visible={false}
          scale={state.definition.size}
          ref={(mesh) => {
            if (mesh) decoys.current.set(i, mesh);
            else decoys.current.delete(i);
          }}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial
            color={state.definition.model.color}
            transparent
            opacity={0.25}
            wireframe
            depthWrite={false}
          />
        </mesh>
      ))}
    </>
  );
}
