import {
  LoadingManager,
  Mesh,
  SkinnedMesh,
  type Skeleton,
  Texture,
  type Object3D,
  type Material,
  type WebGLRenderer,
} from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** All resources belong to this loaded model. Deduplication avoids double disposal of shared meshes. */
export function disposeModel(root: Object3D): void {
  const geometries = new Set<Mesh['geometry']>(),
    materials = new Set<Material>(),
    textures = new Set<Texture>(),
    skeletons = new Set<Skeleton>();
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    geometries.add(object.geometry);
    if (object instanceof SkinnedMesh) skeletons.add(object.skeleton);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material))
        if (value instanceof Texture) textures.add(value);
    }
  });
  for (const texture of textures) {
    const data: unknown = texture.source.data;
    if (typeof ImageBitmap !== 'undefined' && data instanceof ImageBitmap) data.close();
    texture.dispose();
  }
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
  for (const skeleton of skeletons) skeleton.dispose();
}
/** Local decoder assets respect BASE_URL; no CDN requests. KTX2 workers capped per owning view. */
export class ModelPipeline {
  private readonly loading = new LoadingManager();
  readonly loader = new GLTFLoader(this.loading);
  private readonly ktx: KTX2Loader;
  private readonly models = new Set<Object3D>();
  private disposed = false;
  constructor(renderer: WebGLRenderer, base: string) {
    this.ktx = new KTX2Loader(this.loading)
      .setTranscoderPath(`${base}assets/decoders/basis/`)
      .setWorkerLimit(1)
      .detectSupport(renderer);
    this.loader.setKTX2Loader(this.ktx).setMeshoptDecoder(MeshoptDecoder);
  }
  async load(url: string): Promise<GLTF> {
    if (this.disposed) throw new Error('Model pipeline disposed');
    const model = await this.loader.loadAsync(url);
    if (this.disposed) {
      disposeModel(model.scene);
      throw new Error('Model load cancelled');
    }
    model.scene.traverse((object) => {
      if (object instanceof Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    this.models.add(model.scene);
    return model;
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loading.abort();
    for (const model of this.models) disposeModel(model);
    this.models.clear();
    this.ktx.dispose();
  }
}
