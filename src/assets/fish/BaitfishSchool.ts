import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { disposeObject3D, sharedAssetCache } from '../core/AssetCache';

export interface BaitfishSchoolOptions {
  readonly count?: number;
  readonly radius?: number;
  readonly depthY?: number;
  readonly center?: THREE.Vector3;
}

/**
 * GPU-friendly InstancedMesh schooling baitfish (Iwashi fry) for hotspot indicators.
 * Renders 40-80 fish in 1 single draw call.
 */
export class BaitfishSchool {
  public readonly mesh: THREE.InstancedMesh;
  private readonly count: number;
  private readonly radius: number;
  private readonly depthY: number;
  private readonly center: THREE.Vector3;
  private readonly angles: Float32Array;
  private readonly speeds: Float32Array;
  private readonly radii: Float32Array;
  private readonly yOffsets: Float32Array;
  private readonly dummy = new THREE.Object3D();

  constructor(options: BaitfishSchoolOptions = {}) {
    this.count = options.count ?? 48;
    this.radius = options.radius ?? 2.4;
    this.depthY = options.depthY ?? -0.28;
    this.center = options.center ? options.center.clone() : new THREE.Vector3();

    const geo = sharedAssetCache.getOrCreateGeometry('baitfish-fry-geo', () => {
      // Sleek 12-triangle diamond/spindle silhouette for instanced fry
      const g = new THREE.ConeGeometry(0.024, 0.16, 4);
      g.rotateX(Math.PI / 2);
      g.scale(0.65, 1.0, 1.0);
      return g;
    });

    const mat = sharedAssetCache.getOrCreateMaterial('baitfish-fry-mat', () =>
      new THREE.MeshStandardMaterial({
        color: 0xdbeaf2,
        emissive: new THREE.Color(ART_PALETTE.seaShallow),
        emissiveIntensity: 0.12,
        roughness: 0.25,
        metalness: 0.45,
        flatShading: true,
      })
    );

    this.mesh = new THREE.InstancedMesh(geo, mat, this.count);
    this.mesh.name = 'Prop_BaitfishSchool';
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;

    this.angles = new Float32Array(this.count);
    this.speeds = new Float32Array(this.count);
    this.radii = new Float32Array(this.count);
    this.yOffsets = new Float32Array(this.count);

    for (let i = 0; i < this.count; i++) {
      this.angles[i] = (i / this.count) * Math.PI * 2 + (i % 5) * 0.2;
      this.speeds[i] = 0.6 + ((i * 37) % 100) / 140;
      this.radii[i] = this.radius * (0.35 + ((i * 53) % 100) / 150);
      this.yOffsets[i] = this.depthY + (((i * 29) % 100) / 100 - 0.5) * 0.24;
    }

    this.update(0);
  }

  public setCenter(x: number, y: number, z: number): void {
    this.center.set(x, y, z);
  }

  public update(elapsedSec: number): void {
    for (let i = 0; i < this.count; i++) {
      const angle = this.angles[i]! + elapsedSec * this.speeds[i]!;
      const r = this.radii[i]!;
      const x = this.center.x + Math.cos(angle) * r;
      const z = this.center.z + Math.sin(angle) * r;
      const y = this.center.y + this.yOffsets[i]! + Math.sin(elapsedSec * 3 + i) * 0.03;

      this.dummy.position.set(x, y, z);
      // Tangent yaw around circle + gentle dart wiggle
      this.dummy.rotation.set(0, -angle + Math.sin(elapsedSec * 10 + i) * 0.08, 0);
      const scale = 0.85 + ((i * 19) % 10) * 0.04;
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    disposeObject3D(this.mesh, false);
  }
}
