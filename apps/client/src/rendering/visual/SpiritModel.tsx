import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  LinearFilter,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
  TextureLoader,
  type Sprite,
  type SpriteMaterial,
  type Texture,
} from 'three';
import { useVisuals } from './VisualContext';
import { SpiritMeshModel } from './SpiritMeshModel';
import { spiritSpriteAtlas, spiritSpriteFrame, spiritSpriteUv } from './spiritSprite';

type Props = Parameters<typeof SpiritMeshModel>[0];
function applyFrame(texture: Texture, frame: number) {
  const uv = spiritSpriteUv(frame);
  texture.repeat.set(uv.width, uv.height);
  texture.offset.set(uv.x, uv.y);
}

/** A camera-facing 2D card. World movement and collision remain owned by each existing scene. */
export function SpiritModel(props: Props) {
  const { reducedMotion } = useVisuals();
  const sprite = useRef<Sprite>(null),
    material = useRef<SpriteMaterial>(null);
  const elapsed = useRef(0),
    lastFrame = useRef(-1);
  const [atlas, setAtlas] = useState<Texture | null>(null);
  const [failed, setFailed] = useState(false);
  const currentState = useRef(props.state);
  useEffect(() => {
    currentState.current = props.state;
  }, [props.state]);
  useEffect(() => {
    let active = true;
    const texture = new TextureLoader().load(
      `${import.meta.env.BASE_URL}${spiritSpriteAtlas.path}`,
      (loaded) => {
        if (!active) return;
        loaded.colorSpace = SRGBColorSpace;
        loaded.magFilter = LinearFilter;
        loaded.minFilter = LinearMipmapLinearFilter;
        applyFrame(loaded, spiritSpriteFrame(currentState.current, 0, true));
        setAtlas(loaded);
      },
      undefined,
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
      texture.dispose();
    };
  }, []);
  useFrame((_, dt) => {
    if (!atlas || !sprite.current || !material.current) return;
    if (!props.paused) elapsed.current += Math.min(dt, 0.1);
    const frame = spiritSpriteFrame(props.state, elapsed.current, reducedMotion);
    // Pose changes remain readable while paused; time and secondary movement stay frozen.
    if (frame !== lastFrame.current) {
      applyFrame(atlas, frame);
      lastFrame.current = frame;
    }
    if (props.paused) return;
    sprite.current.position.y = reducedMotion ? 0 : Math.sin(elapsed.current * 1.4) * 0.045;
    material.current.rotation = reducedMotion ? 0 : Math.sin(elapsed.current * 0.9) * 0.016;
  });
  if (props.disguised || failed || !atlas) return <SpiritMeshModel {...props} />;
  return (
    <sprite
      ref={sprite}
      visible={props.state !== 'Captured' && atlas !== null}
      scale={[2.2, props.state === 'Weakened' ? 1.9 : 2.2, 1]}
    >
      <spriteMaterial
        ref={material}
        transparent
        alphaTest={0.035}
        depthTest
        depthWrite={false}
        toneMapped={false}
        fog
        opacity={props.state === 'Weakened' ? 0.78 : 1}
      >
        {atlas && <primitive attach="map" object={atlas} dispose={null} />}
      </spriteMaterial>
    </sprite>
  );
}
