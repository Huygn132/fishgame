import * as THREE from 'three';
import type { FishRig } from './FishBuilder';

export type FishAnimMode = 'swim' | 'struggle' | 'jump' | 'held';

/**
 * Procedural fish spine & fin animator.
 * Bend weight increases smoothly from 0.0 at snout (+0.5) to 1.0 at tail (-0.5).
 * Zero allocations during update().
 */
export class FishAnimator {
  public update(
    rig: FishRig,
    mode: FishAnimMode,
    elapsedSec: number,
    intensity = 1.0
  ): void {
    let freq = 2.0;
    let amp = 0.075;
    let rollAmp = 0.05;

    switch (mode) {
      case 'swim':
        freq = 1.8 + intensity * 1.4;
        amp = 0.055 * (0.7 + intensity * 0.5);
        rollAmp = 0.03;
        break;
      case 'struggle':
        freq = 5.8 + intensity * 1.5;
        amp = 0.13 * (0.8 + intensity * 0.4);
        rollAmp = 0.24 * intensity;
        break;
      case 'jump':
        freq = 6.5;
        amp = 0.15;
        rollAmp = 0.18;
        break;
      case 'held':
        freq = 2.6;
        amp = 0.045;
        rollAmp = 0.04;
        break;
    }

    const phase = elapsedSec * freq * Math.PI * 2;

    if (rig.restPositions) {
      const posAttr = rig.bodyMesh.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const rest = rig.restPositions;
      const count = posAttr.count;

      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        const rx = rest[ix]!;
        const ry = rest[ix + 1]!;
        const rz = rest[ix + 2]!;

        // Normalized position from nose (0) to tail (1)
        const u = Math.min(1, Math.max(0, 0.5 - rz));
        const weight = u * u;
        const wave = Math.sin(phase - u * 4.2) * amp * weight;

        arr[ix] = rx + wave;
        arr[ix + 1] = ry;
        arr[ix + 2] = rz;
      }
      posAttr.needsUpdate = true;
    }

    // Tail fin swings in phase with caudal peduncle
    rig.tailGroup.rotation.y = Math.sin(phase - 4.2) * (amp * 3.8);

    // Pectoral fins flutter
    const pecFlutter = Math.sin(phase * 0.85) * 0.28;
    rig.pectoralL.rotation.z = pecFlutter;
    rig.pectoralR.rotation.z = -pecFlutter;

    // Roll & subtle yaw
    rig.root.rotation.z = Math.sin(phase * 0.5) * rollAmp;
  }
}
