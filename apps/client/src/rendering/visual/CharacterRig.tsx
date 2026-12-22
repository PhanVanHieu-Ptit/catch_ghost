import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { approach, palette } from '../../config/visual';
/** Original adult maintenance uniform, compact work boots, asymmetric patched satchel. */
export function CharacterRig({
  color = palette.wall,
  expression = 'Idle',
}: {
  color?: string;
  expression?: string | (() => string);
}) {
  const face = useRef<Group>(null);
  useFrame((_, dt) => {
    if (!face.current) return;
    const current = typeof expression === 'function' ? expression() : expression;
    const scared = ['Falling', 'Capturing', 'Captured', 'Incapacitated'].includes(current);
    const mouth = face.current.getObjectByName('mouth');
    if (mouth)
      mouth.scale.y = approach(mouth.scale.y, scared ? 2.5 : current === 'Running' ? 1.6 : 0.6, dt);
    for (const side of [-1, 1]) {
      const brow = face.current.getObjectByName(`brow${side}`);
      if (brow)
        brow.rotation.z = approach(
          brow.rotation.z,
          side * (scared ? -0.28 : current === 'Carrying' ? 0.22 : 0.06),
          dt,
        );
    }
  });
  return (
    <group name="rig">
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.2, 0.61, 6]} />
        <meshStandardMaterial color={color} flatShading roughness={0.95} />
      </mesh>
      <mesh position={[0, -0.12, 0]} castShadow>
        <boxGeometry args={[0.45, 0.09, 0.3]} />
        <meshStandardMaterial color={palette.ink} />
      </mesh>
      <mesh position={[-0.12, 0.24, -0.212]}>
        <boxGeometry args={[0.12, 0.12, 0.025]} />
        <meshStandardMaterial color={palette.brass} />
      </mesh>
      <mesh position={[0.12, 0.1, -0.205]}>
        <boxGeometry args={[0.12, 0.19, 0.045]} />
        <meshStandardMaterial color={palette.ink} />
      </mesh>
      <mesh position={[0.02, 0.18, 0.22]} castShadow>
        <boxGeometry args={[0.3, 0.4, 0.16]} />
        <meshStandardMaterial color="#886b4a" roughness={1} />
      </mesh>
      <group position={[0, 0.59, 0]} ref={face}>
        <mesh castShadow>
          <sphereGeometry args={[0.205, 6, 4]} />
          <meshStandardMaterial color="#c89e7a" flatShading roughness={1} />
        </mesh>
        <mesh position={[0, 0.13, 0.02]} castShadow>
          <cylinderGeometry args={[0.19, 0.23, 0.1, 6]} />
          <meshStandardMaterial color={palette.ink} flatShading />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * 0.075, 0.025, -0.178]}>
              <boxGeometry args={[0.035, 0.04, 0.025]} />
              <meshStandardMaterial color={palette.ink} />
            </mesh>
            <mesh name={`brow${side}`} position={[side * 0.075, 0.085, -0.17]}>
              <boxGeometry args={[0.065, 0.018, 0.025]} />
              <meshStandardMaterial color={palette.ink} />
            </mesh>
          </group>
        ))}
        <mesh name="mouth" position={[0, -0.08, -0.17]}>
          <boxGeometry args={[0.065, 0.025, 0.022]} />
          <meshStandardMaterial color="#543b40" />
        </mesh>
        <mesh position={[0, 0.155, -0.18]} userData={{ bloom: true }}>
          <boxGeometry args={[0.08, 0.045, 0.045]} />
          <meshStandardMaterial
            color={palette.brass}
            emissive={palette.brass}
            emissiveIntensity={1.5}
          />
        </mesh>
      </group>
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          <group name={side === -1 ? 'leftLeg' : 'rightLeg'} position={[side * 0.13, -0.2, 0]}>
            <mesh position={[0, -0.25, 0]} castShadow>
              <boxGeometry args={[0.17, 0.48, 0.21]} />
              <meshStandardMaterial color={palette.ink} roughness={1} />
            </mesh>
            <mesh position={[0, -0.52, -0.045]} castShadow>
              <boxGeometry args={[0.2, 0.16, 0.32]} />
              <meshStandardMaterial color="#18272e" />
            </mesh>
            <mesh position={[0, -0.23, -0.115]}>
              <boxGeometry args={[0.13, 0.15, 0.035]} />
              <meshStandardMaterial color="#6b7567" />
            </mesh>
          </group>
          <group name={side === -1 ? 'leftArm' : 'rightArm'} position={[side * 0.29, 0.35, 0]}>
            <mesh position={[0, -0.16, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.075, 0.33, 5]} />
              <meshStandardMaterial color={color} roughness={1} flatShading />
            </mesh>
            <mesh position={[0, -0.27, 0]}>
              <boxGeometry args={[0.16, 0.055, 0.16]} />
              <meshStandardMaterial color={palette.brass} />
            </mesh>
            <mesh position={[0, -0.39, 0]} castShadow>
              <boxGeometry args={[0.13, 0.18, 0.14]} />
              <meshStandardMaterial color="#886c50" />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}
