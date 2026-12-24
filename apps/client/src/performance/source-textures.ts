import { CompressedTexture, Mesh, Sprite, Texture, type Object3D } from 'three';

/** Source data only; excludes render targets, driver padding and other GPU allocations. */
export function sourceTextureBytes(scene: Object3D): number {
  const textures = new Set<Texture>();
  scene.traverse((object) => {
    if (!(object instanceof Mesh) && !(object instanceof Sprite)) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material])
      for (const value of Object.values(material))
        if (value instanceof Texture && !value.isRenderTargetTexture) textures.add(value);
  });
  let bytes = 0;
  for (const texture of textures) {
    if (texture instanceof CompressedTexture) {
      for (const mip of texture.mipmaps) bytes += mip.data.byteLength;
    } else {
      const image = texture.image as { width?: number; height?: number } | undefined;
      bytes +=
        (image?.width ?? 0) * (image?.height ?? 0) * 4 * (texture.generateMipmaps ? 4 / 3 : 1);
    }
  }
  return bytes;
}
