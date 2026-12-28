import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  LinearFilter,
  SRGBColorSpace,
  TextureLoader,
  PlaneGeometry,
  OrthographicCamera,
  BufferGeometry,
  Float32BufferAttribute,
  type Texture,
  type Mesh,
  type Group,
} from 'three';
import type { MiniRun } from '@da-hanh/game-core';
import type { MiniPoint } from '@da-hanh/shared';
import { miniArt } from '../config/mini2d';

type SceneRun = Readonly<
  Pick<
    MiniRun,
    | 'position'
    | 'previous'
    | 'loot'
    | 'ghosts'
    | 'hidden'
    | 'light'
    | 'grace'
    | 'moving'
    | 'travelled'
    | 'facing'
    | 'elapsed'
    | 'config'
    | 'mission'
    | 'linked'
  >
>;
interface Props {
  run: SceneRun;
  onFrame(dt: number): number;
  onReady(canvas: HTMLCanvasElement): void;
  onMove(p: MiniPoint): void;
  onFailure(): void;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  label: string;
  loading: string;
}
type Images = { background: Texture; hero: Texture; objects: Texture };
/** Adjust UVs, not image bytes or texture offsets: every sprite shares its atlas GPU upload. */
export function miniFrame(
  geo: PlaneGeometry,
  columns: number,
  rows: number,
  column: number,
  row: number,
) {
  const inset = 0.035,
    u0 = (column + inset) / columns,
    u1 = (column + 1 - inset) / columns,
    v0 = 1 - (row + 1 - inset) / rows,
    v1 = 1 - (row + inset) / rows;
  const uv = geo.getAttribute('uv');
  uv.setXY(0, u0, v1);
  uv.setXY(1, u1, v1);
  uv.setXY(2, u0, v0);
  uv.setXY(3, u1, v0);
  uv.needsUpdate = true;
}
function ArtSprite({
  texture,
  columns,
  rows,
  width,
  height,
  position,
  frame,
  visible = () => true,
  opacity = () => 1,
  baseline = 0.5,
}: {
  texture: Texture;
  columns: number;
  rows: number;
  width: number;
  height: number;
  position: () => MiniPoint;
  frame: () => [number, number];
  visible?: () => boolean;
  opacity?: () => number;
  baseline?: number;
}) {
  const mesh = useRef<Mesh>(null),
    last = useRef('');
  const geometry = useMemo(() => new PlaneGeometry(width, height), [width, height]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(() => {
    if (!mesh.current) return;
    const p = position(),
      [column, row] = frame(),
      key = `${column}:${row}`;
    if (key !== last.current) {
      miniFrame(geometry, columns, rows, column, row);
      last.current = key;
    }
    mesh.current.position.set(p.x, -p.y + (baseline - 0.5) * height, 3);
    mesh.current.renderOrder = 1000 + p.y;
    mesh.current.visible = visible();
    const material = mesh.current.material;
    if (!Array.isArray(material)) material.opacity = opacity();
  });
  return (
    <mesh ref={mesh} geometry={geometry}>
      <meshBasicMaterial
        map={texture}
        transparent
        alphaTest={0.07}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
function Roof({
  texture,
  x,
  y,
  w,
  h,
}: {
  texture: Texture;
  x: number;
  y: number;
  w: number;
  h: number;
}) {
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(w, h),
      uv = g.getAttribute('uv');
    uv.setXY(0, x / 1600, 1 - y / 1000);
    uv.setXY(1, (x + w) / 1600, 1 - y / 1000);
    uv.setXY(2, x / 1600, 1 - (y + h) / 1000);
    uv.setXY(3, (x + w) / 1600, 1 - (y + h) / 1000);
    return g;
  }, [x, y, w, h]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={[x + w / 2, -y - h / 2, 5]} renderOrder={3000}>
      <meshBasicMaterial map={texture} depthTest={false} toneMapped={false} />
    </mesh>
  );
}
function Stage(props: Props & { images: Images }) {
  const { gl, size, set } = useThree();
  const camera = useRef<OrthographicCamera | null>(null);
  const { onReady, onFailure } = props;
  const cone = useRef<Mesh>(null);
  const coneGeometry = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new Float32BufferAttribute([0, 0, 0, -52, -155, 0, 52, -155, 0], 3),
    );
    return geometry;
  }, []);
  useEffect(() => () => coneGeometry.dispose(), [coneGeometry]);
  const alpha = useRef(1),
    view = useRef({ w: 1600, h: 1000, follow: false });
  const player = useRef<Group>(null);
  const signal = useRef<Group>(null);
  useEffect(() => {
    const lens = new OrthographicCamera(-800, 800, 500, -500, 0.1, 1000);
    lens.position.set(800, -500, 100);
    camera.current = lens;
    set({ camera: lens });
  }, [set]);
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height),
      follow = aspect < 1.1;
    const h = follow ? 750 : Math.max(1000, 1600 / aspect),
      w = h * aspect;
    view.current = { w, h, follow };
    const lens = camera.current;
    if (!lens) return;
    lens.left = -w / 2;
    lens.right = w / 2;
    lens.top = h / 2;
    lens.bottom = -h / 2;
    lens.updateProjectionMatrix();
  }, [size]);
  useEffect(() => {
    const failed = (event: Event) => {
      event.preventDefault();
      onFailure();
    };
    gl.domElement.addEventListener('webglcontextlost', failed);
    onReady(gl.domElement);
    return () => gl.domElement.removeEventListener('webglcontextlost', failed);
  }, [gl, onReady, onFailure]);
  const interpolated = () => ({
    x: props.run.previous.x + (props.run.position.x - props.run.previous.x) * alpha.current,
    y: props.run.previous.y + (props.run.position.y - props.run.previous.y) * alpha.current,
  });
  useFrame((_, dt) => {
    alpha.current = props.onFrame(dt);
    const p = interpolated(),
      v = view.current;
    const x = v.follow ? Math.max(v.w / 2, Math.min(1600 - v.w / 2, p.x)) : 800;
    const y = v.follow ? Math.max(v.h * 0.2, Math.min(1000 - v.h * 0.2, p.y + v.h * 0.1)) : 500;
    camera.current?.position.set(x, -y, 100);
    if (cone.current) {
      cone.current.visible = props.run.light && !props.run.hidden;
      cone.current.rotation.z = (props.run.facing * Math.PI) / 2;
    }
    if (player.current) player.current.position.set(p.x, -p.y, 1);
    if (signal.current) signal.current.visible = !props.run.linked;
  }, -1);
  const spriteFrame = (): [number, number] => [
    props.run.facing,
    props.reducedMotion || !props.run.moving ? 0 : Math.floor(props.run.travelled / 20) % 2,
  ];
  return (
    <>
      <color attach="background" args={['#102c2b']} />
      <mesh
        position={[800, -500, 0]}
        onPointerDown={(event) => {
          event.stopPropagation();
          if (event.button === 0) props.onMove({ x: event.point.x, y: -event.point.y });
        }}
      >
        <planeGeometry args={[1600, 1000]} />
        <meshBasicMaterial map={props.images.background} toneMapped={false} />
      </mesh>
      <mesh
        position={[props.run.config.map.exit.x, -props.run.config.map.exit.y, 1]}
        renderOrder={1}
      >
        <ringGeometry args={[38, 42, 48]} />
        <meshBasicMaterial color="#ffdc8a" transparent opacity={0.7} depthTest={false} />
      </mesh>
      {props.run.config.map.hiding.map((h) => (
        <mesh key={h.id} position={[h.x, -h.y, 1]} renderOrder={1}>
          <ringGeometry args={[14, 17, 24]} />
          <meshBasicMaterial color="#8fd2be" transparent opacity={0.55} depthTest={false} />
        </mesh>
      ))}
      {props.run.mission && (
        <group
          ref={signal}
          position={[
            props.run.mission.operation.position.x,
            -props.run.mission.operation.position.y,
            2,
          ]}
        >
          <mesh renderOrder={3}>
            <ringGeometry args={[30, 34, 32]} />
            <meshBasicMaterial color="#a8f0df" depthTest={false} />
          </mesh>
          <mesh renderOrder={3} rotation={[0, 0, Math.PI / 4]}>
            <planeGeometry args={[16, 16]} />
            <meshBasicMaterial color="#a8f0df" depthTest={false} />
          </mesh>
        </group>
      )}
      {props.run.loot.map((item) => (
        <group key={item.id}>
          <ArtSprite
            texture={props.images.objects}
            columns={3}
            rows={3}
            width={64}
            height={64}
            position={() => item.position}
            frame={() => [
              item.definition.kind === 'bell' ? 0 : item.definition.kind === 'ticket' ? 1 : 2,
              2,
            ]}
            visible={() => item.custody === 'world'}
          />
        </group>
      ))}
      {props.run.ghosts.map((g) => (
        <group key={g.definition.id}>
          <ArtSprite
            texture={props.images.objects}
            columns={3}
            rows={3}
            width={115}
            height={115}
            baseline={0.84}
            position={() => ({
              x: g.previous.x + (g.position.x - g.previous.x) * alpha.current,
              y:
                g.previous.y +
                (g.position.y - g.previous.y) * alpha.current -
                (props.reducedMotion ? 0 : Math.sin(props.run.elapsed * 2) * 3),
            })}
            frame={() => [
              g.state === 'patrol' ? 0 : g.state === 'alert' ? 1 : 2,
              g.definition.kind === 'bell' ? 0 : 1,
            ]}
          />
        </group>
      ))}
      <group ref={player}>
        <mesh ref={cone} geometry={coneGeometry} position={[8, 45, 0.5]} renderOrder={1}>
          <meshBasicMaterial
            color="#ffe2a0"
            transparent
            opacity={0.16}
            depthTest={false}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh visible={!props.run.hidden} renderOrder={2} scale={[1, 0.32, 1]}>
          <circleGeometry args={[22, 24]} />
          <meshBasicMaterial color="#172b2b" transparent opacity={0.32} depthTest={false} />
        </mesh>
      </group>
      <ArtSprite
        texture={props.images.hero}
        columns={4}
        rows={2}
        width={106}
        height={142}
        baseline={0.9}
        position={interpolated}
        frame={spriteFrame}
        visible={() => !props.run.hidden}
        opacity={() => (props.run.grace > 0 ? 0.62 : 1)}
      />
      <Roof texture={props.images.background} x={0} y={653} w={700} h={100} />
      <Roof texture={props.images.background} x={920} y={653} w={680} h={100} />
    </>
  );
}
function Assets(props: Props) {
  const [images, setImages] = useState<Images | null>(null);
  const { onFailure } = props;
  useEffect(() => {
    let active = true,
      loaded = 0;
    const loader = new TextureLoader(),
      textures: Texture[] = [];
    const loadedImage = () => {
      if (!active) return;
      loaded++;
      if (loaded === 3)
        setImages({ background: textures[0]!, hero: textures[1]!, objects: textures[2]! });
    };
    for (const path of Object.values(miniArt)) {
      const texture = loader.load(
        `${import.meta.env.BASE_URL}${path}`,
        loadedImage,
        undefined,
        () => {
          if (active) onFailure();
        },
      );
      texture.colorSpace = SRGBColorSpace;
      texture.magFilter = LinearFilter;
      textures.push(texture);
    }
    return () => {
      active = false;
      for (const texture of textures) texture.dispose();
    };
  }, [onFailure]);
  return images ? <Stage {...props} images={images} /> : null;
}
export default function MiniScene(props: Props) {
  return (
    <Canvas
      orthographic
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: false }}
      aria-label={props.label}
      fallback={<p role="alert">{props.loading}</p>}
    >
      <Assets {...props} />
    </Canvas>
  );
}
