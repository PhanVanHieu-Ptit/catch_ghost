import { useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  type Group,
  type BufferGeometry,
  type Texture,
} from 'three';
import { approach, palette } from '../../config/visual';
import { useVisuals } from './VisualContext';
import {
  spiritShroud,
  spiritCowl,
  spiritFace,
  spiritSleeve,
  spiritHand,
  spiritMantle,
  type SpiritSurface,
} from './spiritGeometry';
import { spiritMaterialPixels } from './spiritMaterials';

type Maps = ReturnType<typeof spiritMaterialPixels>;
const computeNormals = (geometry: BufferGeometry) => geometry.computeVertexNormals();
const uploadTexture = (texture: Texture) => {
  texture.needsUpdate = true;
};
function Surface({ data, children }: { data: SpiritSurface; children: ReactNode }) {
  return (
    <mesh castShadow>
      <bufferGeometry onUpdate={computeNormals}>
        <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[data.colors, 3]} />
        <bufferAttribute attach="attributes-uv" args={[data.uvs, 2]} />
        <bufferAttribute attach="index" args={[data.indices, 1]} />
      </bufferGeometry>
      {children}
    </mesh>
  );
}
/** Declarative textures/materials/geometries are owned and disposed by R3F, including LOD changes. */
function Material({ maps, skin = false }: { maps: Maps; skin?: boolean }) {
  return (
    <meshStandardMaterial
      vertexColors
      roughness={skin ? 0.82 : 0.98}
      side={DoubleSide}
      bumpScale={skin ? 0.003 : 0.012}
    >
      <dataTexture
        attach="map"
        args={[maps.color, maps.size, maps.size, RGBAFormat]}
        colorSpace={SRGBColorSpace}
        wrapS={RepeatWrapping}
        wrapT={RepeatWrapping}
        magFilter={LinearFilter}
        minFilter={LinearMipmapLinearFilter}
        generateMipmaps
        onUpdate={uploadTexture}
      />
      <dataTexture
        attach="bumpMap"
        args={[maps.bump, maps.size, maps.size, RGBAFormat]}
        wrapS={RepeatWrapping}
        wrapT={RepeatWrapping}
        magFilter={LinearFilter}
        minFilter={LinearMipmapLinearFilter}
        generateMipmaps
        onUpdate={uploadTexture}
      />
    </meshStandardMaterial>
  );
}

/** The archive mourner: a hunched, soaked silhouette with a sculpted, asymmetric face. */
export function SpiritMeshModel({
  identity,
  state,
  color = palette.resonance,
  disguised = false,
  paused = false,
}: {
  identity: string;
  state: string;
  color?: string;
  disguised?: boolean;
  paused?: boolean;
}) {
  const body = useRef<Group>(null),
    head = useRef<Group>(null),
    leftArm = useRef<Group>(null),
    rightArm = useRef<Group>(null),
    leftWrist = useRef<Group>(null),
    rightWrist = useRef<Group>(null),
    phase = useRef(0);
  const { reducedMotion, quality } = useVisuals();
  const detailed = quality !== 'low';
  const variant = [...identity].reduce((a, c) => a + c.charCodeAt(0), 0) % 3;
  const surfaces = useMemo(
    () => ({
      shroud: spiritShroud(variant, detailed),
      cowl: spiritCowl(variant, detailed),
      face: spiritFace(detailed),
      mantle: spiritMantle(variant),
      leftSleeve: spiritSleeve(-1),
      rightSleeve: spiritSleeve(1),
      leftHand: spiritHand(-1),
      rightHand: spiritHand(1),
    }),
    [variant, detailed],
  );
  const cloth = useMemo(() => spiritMaterialPixels('cloth', detailed ? 128 : 64), [detailed]);
  const skin = useMemo(() => spiritMaterialPixels('skin', detailed ? 128 : 64), [detailed]);
  const threat = ['Alert', 'Chase', 'Hunt', 'Interact', 'Attacking'].includes(state);
  const seamColor = threat ? palette.danger : color;
  useFrame((_, dt) => {
    if (!body.current || paused) return;
    const delta = Math.min(dt, 0.1);
    phase.current += delta;
    const t = phase.current;
    body.current.position.y = reducedMotion ? 0 : Math.sin(t * 1.1) * 0.035;
    body.current.rotation.z = reducedMotion ? -0.025 : -0.025 + Math.sin(t * 0.65) * 0.018;
    body.current.rotation.x = approach(body.current.rotation.x, threat ? 0.2 : 0.085, delta);
    body.current.scale.y = approach(body.current.scale.y, state === 'Weakened' ? 0.82 : 1, delta);
    if (head.current) {
      head.current.rotation.z = reducedMotion ? -0.13 : -0.13 + Math.sin(t * 0.6) * 0.035;
      head.current.rotation.y = reducedMotion ? 0.05 : 0.05 + Math.sin(t * 0.43) * 0.07;
    }
    for (const [index, arm] of [leftArm.current, rightArm.current].entries()) {
      if (arm)
        arm.rotation.x = approach(
          arm.rotation.x,
          threat ? -1.14 + index * 0.19 : -0.05 - index * 0.09,
          delta,
          3.5,
        );
    }
    for (const [index, wrist] of [leftWrist.current, rightWrist.current].entries()) {
      if (wrist)
        wrist.rotation.x = reducedMotion ? 0.17 : 0.17 + Math.sin(t * 0.85 + index * 1.8) * 0.09;
    }
  });
  return (
    <group visible={state !== 'Captured'}>
      <group ref={body} rotation={[0.085, 0, -0.025]}>
        {disguised ? (
          <mesh castShadow>
            <boxGeometry args={[0.8, 0.65, 0.8]} />
            <meshStandardMaterial color={palette.brass} flatShading />
          </mesh>
        ) : (
          <>
            <Surface data={surfaces.shroud}>
              <Material maps={cloth} />
            </Surface>
            <Surface data={surfaces.mantle}>
              <Material maps={cloth} />
            </Surface>
            <Surface data={surfaces.cowl}>
              <Material maps={cloth} />
            </Surface>
            <mesh position={[0, 0.49, 0.065]} rotation={[0.2, 0, 0]} scale={[0.067, 0.17, 0.063]}>
              <sphereGeometry args={[1, 12, 12]} />
              <meshStandardMaterial color="#7b897c" roughness={0.95} />
            </mesh>
            {/* +Z faces the actual movement heading; the cowl opening frames the face. */}
            <group
              ref={head}
              position={[0.015, 0.755, 0.04]}
              rotation={[0.085, 0.05, -0.13]}
              scale={[0.9, 0.92, 0.9]}
            >
              <Surface data={surfaces.face}>
                <Material maps={skin} skin />
              </Surface>
              {[-1, 1].map((side) => (
                <group key={side} position={[side * 0.077, side === -1 ? 0.044 : 0.052, 0.127]}>
                  <mesh scale={[0.034, 0.016, 0.017]}>
                    <sphereGeometry args={[1, 12, 8]} />
                    <meshBasicMaterial color="#101b1b" />
                  </mesh>
                  <mesh
                    position={[side * -0.003, -0.001, 0.014]}
                    scale={[0.01, 0.0045, 0.004]}
                    userData={{ bloom: true }}
                  >
                    <sphereGeometry args={[1, 10, 6]} />
                    <meshStandardMaterial
                      color="#dfd9ae"
                      emissive={seamColor}
                      emissiveIntensity={0.65}
                    />
                  </mesh>
                </group>
              ))}
            </group>
            {([-1, 1] as const).map((side) => (
              <group
                key={side}
                ref={side === -1 ? leftArm : rightArm}
                position={[side * 0.285, side === -1 ? 0.34 : 0.3, -0.012]}
                rotation={[-0.1, side * 0.06, side * 0.07]}
              >
                <Surface data={side === -1 ? surfaces.leftSleeve : surfaces.rightSleeve}>
                  <Material maps={cloth} />
                </Surface>
                <group ref={side === -1 ? leftWrist : rightWrist} position={[0, -0.48, 0.06]}>
                  <group position={[0, 0.48, -0.06]}>
                    <Surface data={side === -1 ? surfaces.leftHand : surfaces.rightHand}>
                      <Material maps={skin} skin />
                    </Surface>
                  </group>
                </group>
              </group>
            ))}
            {/* Handwritten archive tally strokes; original, nonreligious inventory marks. */}
            {[0, 1, 2].map((i) => (
              <group
                key={i}
                position={[(i - 1) * 0.085, 0.23 - i * 0.055, 0.302 + i * 0.005]}
                rotation={[0.09, 0, (i - 1) * 0.13]}
              >
                <mesh>
                  <planeGeometry args={[0.061, 0.26 + i * 0.05]} />
                  <meshStandardMaterial color="#a19a71" side={DoubleSide} roughness={1} />
                </mesh>
                {[0, 1, 2].map((mark) => (
                  <mesh
                    key={mark}
                    position={[(mark - 1) * 0.012, 0.055 - mark * 0.035, 0.002]}
                    rotation={[0, 0, -0.3 + mark * 0.18]}
                  >
                    <planeGeometry args={[0.024, 0.006]} />
                    <meshStandardMaterial color="#4e5140" side={DoubleSide} />
                  </mesh>
                ))}
                <mesh position={[0, -0.07, 0.003]}>
                  <planeGeometry args={[0.013, 0.023]} />
                  <meshStandardMaterial color={seamColor} side={DoubleSide} roughness={1} />
                </mesh>
              </group>
            ))}
          </>
        )}
      </group>
    </group>
  );
}
