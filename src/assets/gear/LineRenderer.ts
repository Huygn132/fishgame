import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { disposeObject3D, sharedAssetCache } from '../core/AssetCache';

const LINE_SEGMENTS = 16;

export interface FishingLineRig {
  readonly line: THREE.Line;
  readonly bobber: THREE.Group;
  /**
   * Updates line geometry between rod tip and lure/bait world position.
   * Zero allocations during update.
   */
  update: (
    tipWorldPos: THREE.Vector3,
    lureWorldPos: THREE.Vector3,
    tension01: number,
    showBobber?: boolean
  ) => void;
  setLineColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * Dynamic catenary/taut fishing line + optional high-visibility Japanese coastal float (uki).
 */
export function buildFishingLineRig(initialColor = 0xeaf7fa): FishingLineRig {
  const positions = new Float32Array((LINE_SEGMENTS + 1) * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.LineBasicMaterial({
    color: initialColor,
    transparent: true,
    opacity: 0.85,
  });

  const line = new THREE.Line(geo, mat);
  line.name = 'Gear_FishingLine';
  line.frustumCulled = false;

  // Stylized red/white float (bobber)
  const bobber = new THREE.Group();
  bobber.name = 'Gear_Float';
  const topMat = sharedAssetCache.getOrCreateMaterial('bobber-red', () =>
    new THREE.MeshStandardMaterial({ color: ART_PALETTE.accentVermilion, roughness: 0.35 })
  );
  const botMat = sharedAssetCache.getOrCreateMaterial('bobber-cream', () =>
    new THREE.MeshStandardMaterial({ color: ART_PALETTE.plasterCream, roughness: 0.4 })
  );
  const topCone = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('bobber-top', () => new THREE.ConeGeometry(0.022, 0.045, 8)),
    topMat
  );
  topCone.position.y = 0.022;
  const botCone = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('bobber-bot', () => new THREE.ConeGeometry(0.022, 0.045, 8)),
    botMat
  );
  botCone.rotation.x = Math.PI;
  botCone.position.y = -0.022;
  bobber.add(topCone, botCone);
  bobber.visible = false;

  const posAttr = geo.attributes.position as THREE.BufferAttribute;

  const update = (
    tipWorldPos: THREE.Vector3,
    lureWorldPos: THREE.Vector3,
    tension01: number,
    showBobber = false
  ): void => {
    const tClamp = THREE.MathUtils.clamp(tension01, 0, 1);
    const dist = tipWorldPos.distanceTo(lureWorldPos);
    // Slack sag fades smoothly to 0 as line comes under tension
    const sagAmount = Math.max(0, 1 - tClamp * 2.2) * Math.min(0.65, dist * 0.06);

    const arr = posAttr.array as Float32Array;
    for (let i = 0; i <= LINE_SEGMENTS; i++) {
      const u = i / LINE_SEGMENTS;
      const sag = 4 * u * (1 - u) * sagAmount;
      const idx = i * 3;
      arr[idx] = THREE.MathUtils.lerp(tipWorldPos.x, lureWorldPos.x, u);
      arr[idx + 1] = THREE.MathUtils.lerp(tipWorldPos.y, lureWorldPos.y, u) - sag;
      arr[idx + 2] = THREE.MathUtils.lerp(tipWorldPos.z, lureWorldPos.z, u);
    }
    posAttr.needsUpdate = true;

    bobber.visible = showBobber;
    if (showBobber) {
      bobber.position.set(lureWorldPos.x, Math.max(0.01, lureWorldPos.y + 0.03), lureWorldPos.z);
    }
  };

  return {
    line,
    bobber,
    update,
    setLineColor: (hex: number) => {
      mat.color.setHex(hex);
    },
    dispose: () => {
      disposeObject3D(line, false);
      disposeObject3D(bobber, false);
    },
  };
}
