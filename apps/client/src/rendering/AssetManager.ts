/// <reference types="vite/client" />
import { BoxGeometry, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import type { PrototypeDefinition } from '@da-hanh/game-core';

/** Per-session cache. Shared primitives opt out of R3F disposal; this owner frees them once. */
export class AssetManager {
  readonly box = new BoxGeometry(1, 1, 1);
  readonly materials = new Map<string, MeshStandardMaterial>();
  private highlighted: string | null = null;
  private readonly baseEmission = new Map<string, number>();
  private texture: Texture | undefined;
  private disposed = false;
  private readonly abort = new AbortController();
  async preload(config: PrototypeDefinition): Promise<void> {
    const timer = window.setTimeout(() => this.abort.abort(), 15000);
    let url: string | undefined;
    let texture: Texture;
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}assets/station-grid.svg`, {
        signal: this.abort.signal,
      });
      if (!response.ok) throw new Error('Required texture unavailable');
      url = URL.createObjectURL(await response.blob());
      const image = new Image();
      image.src = url;
      await image.decode();
      texture = new Texture(image);
      texture.needsUpdate = true;
    } finally {
      window.clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    }
    if (this.disposed) {
      texture.dispose();
      throw new Error('Asset load cancelled');
    }
    this.texture = texture;
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(4, 4);
    for (const entity of config.entities) {
      this.materials.set(
        entity.id,
        new MeshStandardMaterial({
          color: entity.color,
          map: entity.id.endsWith('floor') ? texture : null,
          roughness: 0.95,
          flatShading: true,
          metalness: entity.kind === 'door' ? 0.18 : 0.03,
          emissive:
            entity.emissive ??
            (entity.kind === 'pickup' || entity.kind === 'end' || entity.kind === 'start'
              ? entity.color
              : '#000000'),
          emissiveIntensity: 0.3,
        }),
      );
      this.baseEmission.set(entity.id, this.materials.get(entity.id)!.emissive.getHex());
    }
  }
  setInteractionTarget(id: string | null): void {
    if (id === this.highlighted) return;
    if (this.highlighted) {
      const previous = this.materials.get(this.highlighted);
      if (previous) {
        previous.emissive.setHex(this.baseEmission.get(this.highlighted) ?? 0);
        previous.emissiveIntensity = 0.3;
      }
    }
    this.highlighted = id;
    const next = id ? this.materials.get(id) : undefined;
    if (next) {
      next.emissive.copy(next.color);
      next.emissiveIntensity = 0.7;
    }
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.abort.abort();
    this.box.dispose();
    for (const material of this.materials.values()) material.dispose();
    this.materials.clear();
    this.baseEmission.clear();
    this.highlighted = null;
    this.texture?.dispose();
  }
}
