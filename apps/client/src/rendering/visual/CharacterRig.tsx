import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { approach } from '../../config/visual';

/** Original rain jacket and inventory satchel. Named joints retain the animation contract. */
export function CharacterRig({
  color = '#c99343',
  expression = 'Idle',
  variant = 'carrier',
}: {
  color?: string;
  expression?: string | (() => string);
  variant?: 'carrier' | 'quiet';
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
          Math.PI / 2 + side * (scared ? -0.28 : 0.12),
          dt,
        );
    }
  });
  const ink = '#253b40',
    skin = '#d9a078',
    leather = '#79513a';
  return (
    <group name="rig">
      <mesh position={[0, 0.1, 0]} scale={[1, 1, 0.68]} castShadow>
        <capsuleGeometry args={[0.235, 0.3, 6, 16]} />
        <meshStandardMaterial color={color} roughness={0.88} />
      </mesh>
      <mesh position={[0, -0.12, 0]} scale={[1, 1, 0.7]}>
        <cylinderGeometry args={[0.235, 0.255, 0.19, 16]} />
        <meshStandardMaterial color={color} roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.13, -0.168]}>
        <boxGeometry args={[0.014, 0.44, 0.014]} />
        <meshStandardMaterial color="#e5c98e" />
      </mesh>
      <mesh position={[0, 0.39, 0]} rotation={[0.2, 0, 0]} scale={[1, 1, 0.78]}>
        <torusGeometry args={[0.112, 0.045, 6, 16]} />
        <meshStandardMaterial color="#e4bd77" />
      </mesh>
      <mesh position={[-0.12, 0.24, -0.152]} rotation={[0, 0, 0.08]}>
        <boxGeometry args={[0.115, 0.078, 0.025]} />
        <meshStandardMaterial color="#e6dec3" />
      </mesh>
      <mesh position={[-0.12, 0.24, -0.167]}>
        <boxGeometry args={[0.065, 0.012, 0.006]} />
        <meshStandardMaterial color={ink} />
      </mesh>
      <mesh position={[0.12, 0.08, -0.163]}>
        <boxGeometry args={[0.12, 0.15, 0.035]} />
        <meshStandardMaterial color="#a77332" roughness={1} />
      </mesh>
      <mesh position={[0.12, 0.145, -0.185]}>
        <boxGeometry args={[0.13, 0.035, 0.02]} />
        <meshStandardMaterial color="#e5b866" />
      </mesh>
      <mesh position={[-0.015, 0.08, -0.184]} rotation={[0, 0, -0.55]}>
        <boxGeometry args={[0.06, 0.64, 0.025]} />
        <meshStandardMaterial color={leather} roughness={1} />
      </mesh>
      <mesh
        position={[-0.25, -0.12, 0.09]}
        rotation={[0.08, 0, -0.1]}
        scale={[1, 1, 0.65]}
        castShadow
      >
        <capsuleGeometry args={[variant === 'carrier' ? 0.16 : 0.115, 0.14, 4, 12]} />
        <meshStandardMaterial color={leather} roughness={1} />
      </mesh>
      <mesh position={[-0.25, -0.08, -0.025]}>
        <boxGeometry args={[0.06, 0.06, 0.025]} />
        <meshStandardMaterial color="#c9b784" metalness={0.45} roughness={0.6} />
      </mesh>
      <group position={[0, 0.62, -0.005]} ref={face}>
        <mesh scale={[0.92, 1.1, 0.9]} castShadow>
          <sphereGeometry args={[0.21, 20, 16]} />
          <meshStandardMaterial color={skin} roughness={0.9} />
        </mesh>
        <mesh position={[0, -0.08, -0.04]} scale={[1, 0.8, 0.85]}>
          <sphereGeometry args={[0.16, 16, 12]} />
          <meshStandardMaterial color={skin} roughness={0.9} />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * 0.19, -0.015, 0]} scale={[0.5, 0.8, 0.55]}>
              <sphereGeometry args={[0.068, 10, 8]} />
              <meshStandardMaterial color="#c58b68" />
            </mesh>
            <mesh position={[side * 0.077, 0.015, -0.169]} scale={[0.87, 1.1, 0.44]}>
              <sphereGeometry args={[0.055, 14, 12]} />
              <meshStandardMaterial color="#f2ead6" roughness={0.6} />
            </mesh>
            <mesh position={[side * 0.074, 0.009, -0.192]} scale={[0.8, 1.12, 0.5]}>
              <sphereGeometry args={[0.031, 12, 10]} />
              <meshStandardMaterial color="#4b382b" />
            </mesh>
            <mesh position={[side * 0.074 + 0.006, 0.019, -0.208]}>
              <sphereGeometry args={[0.008, 6, 6]} />
              <meshBasicMaterial color="#fff4d8" />
            </mesh>
            <mesh
              name={`brow${side}`}
              position={[side * 0.078, 0.092, -0.175]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <capsuleGeometry args={[0.01, 0.05, 3, 8]} />
              <meshStandardMaterial color="#382e29" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, -0.035, -0.195]} scale={[0.7, 1, 1]}>
          <sphereGeometry args={[0.037, 12, 10]} />
          <meshStandardMaterial color="#ca8b65" roughness={1} />
        </mesh>
        <mesh name="mouth" position={[0.005, -0.105, -0.168]} scale={[1, 0.65, 0.4]}>
          <sphereGeometry args={[0.038, 12, 8]} />
          <meshStandardMaterial color="#613f36" roughness={1} />
        </mesh>
        <mesh position={[0, 0.15, 0.015]} scale={[1, 0.55, 1]} castShadow>
          <sphereGeometry args={[0.222, 18, 12]} />
          <meshStandardMaterial color={variant === 'quiet' ? ink : '#806148'} roughness={1} />
        </mesh>
        <mesh position={[0, 0.14, -0.16]} scale={[1, 0.18, 1]}>
          <sphereGeometry args={[0.2, 18, 8]} />
          <meshStandardMaterial color={ink} roughness={1} />
        </mesh>
        <mesh position={[0, 0.18, -0.185]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.038, 0.038, 0.035, 12]} />
          <meshStandardMaterial color="#d7c58b" roughness={0.5} />
        </mesh>
      </group>
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          <group name={side === -1 ? 'leftLeg' : 'rightLeg'} position={[side * 0.125, -0.2, 0]}>
            <mesh position={[0, -0.24, 0]} scale={[1, 1, 0.9]} castShadow>
              <capsuleGeometry args={[0.097, 0.31, 5, 12]} />
              <meshStandardMaterial color={ink} roughness={1} />
            </mesh>
            <mesh position={[0, -0.27, -0.08]} scale={[1, 1.2, 0.3]}>
              <sphereGeometry args={[0.076, 10, 8]} />
              <meshStandardMaterial color="#4e635f" roughness={1} />
            </mesh>
            <mesh position={[0, -0.5, -0.035]} scale={[0.83, 0.55, 1.3]} castShadow>
              <sphereGeometry args={[0.14, 14, 10]} />
              <meshStandardMaterial color="#243133" roughness={0.95} />
            </mesh>
            <mesh position={[0, -0.555, -0.04]}>
              <boxGeometry args={[0.22, 0.04, 0.32]} />
              <meshStandardMaterial color="#18242a" />
            </mesh>
          </group>
          <group name={side === -1 ? 'leftArm' : 'rightArm'} position={[side * 0.28, 0.32, 0]}>
            <mesh position={[side * 0.015, -0.13, 0]} castShadow>
              <capsuleGeometry args={[0.096, 0.23, 5, 12]} />
              <meshStandardMaterial color={color} roughness={0.9} />
            </mesh>
            <mesh position={[side * 0.015, -0.28, 0]}>
              <cylinderGeometry args={[0.088, 0.08, 0.05, 12]} />
              <meshStandardMaterial color="#e1cba1" roughness={1} />
            </mesh>
            <mesh position={[side * 0.015, -0.38, -0.01]} scale={[0.75, 1, 0.75]} castShadow>
              <capsuleGeometry args={[0.085, 0.025, 4, 12]} />
              <meshStandardMaterial color={leather} roughness={1} />
            </mesh>
            <mesh position={[-side * 0.045, -0.365, -0.05]} scale={[0.6, 1, 0.7]}>
              <sphereGeometry args={[0.044, 8, 8]} />
              <meshStandardMaterial color={leather} roughness={1} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}
