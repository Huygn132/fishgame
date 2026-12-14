import * as THREE from 'three';

const CACHED_FLAG = '__assetCached';

/**
 * Marks a Three.js resource (BufferGeometry, Material, Texture) as managed by
 * AssetCache so per-instance disposal helpers do not destroy shared GPU buffers.
 */
export function markAsCachedResource<T extends object>(resource: T): T {
  (resource as Record<string, unknown>)[CACHED_FLAG] = true;
  return resource;
}

/**
 * Returns true if the resource is owned by AssetCache.
 */
export function isCachedResource(resource: object): boolean {
  return Boolean((resource as Record<string, unknown>)[CACHED_FLAG]);
}

export interface AssetCacheStats {
  geometries: number;
  materials: number;
  textures: number;
}

/**
 * Centralized GPU resource registry for shared geometries, materials, and CanvasTextures.
 * Prevents duplicate GPU allocations across repeated props, fish, gear, and characters.
 */
export class AssetCache {
  private readonly geometries = new Map<string, THREE.BufferGeometry>();
  private readonly materials = new Map<string, THREE.Material>();
  private readonly textures = new Map<string, THREE.Texture>();

  public getOrCreateGeometry<T extends THREE.BufferGeometry>(
    key: string,
    factory: () => T
  ): T {
    const existing = this.geometries.get(key);
    if (existing) {
      return existing as T;
    }
    const created = markAsCachedResource(factory());
    this.geometries.set(key, created);
    return created;
  }

  public getOrCreateMaterial<T extends THREE.Material>(
    key: string,
    factory: () => T
  ): T {
    const existing = this.materials.get(key);
    if (existing) {
      return existing as T;
    }
    const created = markAsCachedResource(factory());
    this.materials.set(key, created);
    return created;
  }

  public getOrCreateTexture<T extends THREE.Texture>(
    key: string,
    factory: () => T
  ): T {
    const existing = this.textures.get(key);
    if (existing) {
      return existing as T;
    }
    const created = markAsCachedResource(factory());
    this.textures.set(key, created);
    return created;
  }

  public getStats(): AssetCacheStats {
    return {
      geometries: this.geometries.size,
      materials: this.materials.size,
      textures: this.textures.size,
    };
  }

  /**
   * Disposes every cached GPU resource (only call on full game teardown).
   */
  public disposeAll(): void {
    for (const geo of this.geometries.values()) {
      geo.dispose();
    }
    this.geometries.clear();

    for (const mat of this.materials.values()) {
      mat.dispose();
    }
    this.materials.clear();

    for (const tex of this.textures.values()) {
      tex.dispose();
    }
    this.textures.clear();
  }
}

export const sharedAssetCache = new AssetCache();

function disposeMaterial(mat: THREE.Material, includeCached: boolean): void {
  if (!includeCached && isCachedResource(mat)) {
    return;
  }
  const maybeMaps = mat as unknown as Record<string, unknown>;
  for (const key of ['map', 'emissiveMap', 'roughnessMap', 'bumpMap', 'alphaMap']) {
    const tex = maybeMaps[key];
    if (tex instanceof THREE.Texture && (includeCached || !isCachedResource(tex))) {
      tex.dispose();
    }
  }
  mat.dispose();
}

/**
 * Safely disposes all non-cached geometries and materials under an Object3D subtree.
 * Set includeCached=true only when tearing down standalone preview scenes with unshared assets.
 */
export function disposeObject3D(root: THREE.Object3D, includeCached = false): void {
  root.traverse((obj) => {
    const meshLike = obj as THREE.Mesh | THREE.Line | THREE.Points;
    if ('geometry' in meshLike && meshLike.geometry instanceof THREE.BufferGeometry) {
      if (includeCached || !isCachedResource(meshLike.geometry)) {
        meshLike.geometry.dispose();
      }
    }
    if ('material' in meshLike && meshLike.material) {
      if (Array.isArray(meshLike.material)) {
        for (const m of meshLike.material) {
          disposeMaterial(m, includeCached);
        }
      } else {
        disposeMaterial(meshLike.material, includeCached);
      }
    }
  });
}

/**
 * Counts approximate rendered triangles in an Object3D subtree for budget auditing.
 */
export function countTriangles(root: THREE.Object3D): number {
  let tris = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.BufferGeometry) {
      const geo = obj.geometry;
      const mult = obj instanceof THREE.InstancedMesh ? obj.count : 1;
      if (geo.index) {
        tris += (geo.index.count / 3) * mult;
      } else {
        const pos = geo.attributes.position;
        if (pos) {
          tris += (pos.count / 3) * mult;
        }
      }
    }
  });
  return Math.round(tris);
}
