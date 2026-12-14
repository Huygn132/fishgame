export interface FishingZoneDef {
  id: string;
  labelVi: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Outward unit vector pointing from shore/pier into open water */
  waterDirX: number;
  waterDirZ: number;
  /** Minimum dot product between player forward vector and waterDir to count as facing water */
  minFacingDot: number;
  /** Typical water depth at cast distance (meters) */
  baseDepthM: number;
  /** Maximum clear cast distance before hitting opposite wall/boundary */
  maxCastRangeM: number;
  /** Optional baitfish density multiplier */
  baitfishRichness: number;
}

export interface FishingZoneCheck {
  inZone: boolean;
  facingWater: boolean;
  canFish: boolean;
  zone: FishingZoneDef | null;
  recommendedYawRad: number;
  waterDepthM: number;
  maxCastRangeM: number;
}

/**
 * Validates whether the angler is standing at a waterfront spot and facing open water.
 */
export class FishingZoneSystem {
  private readonly zones: FishingZoneDef[] = [];

  public addZone(zone: FishingZoneDef): void {
    this.zones.push(zone);
  }

  public clear(): void {
    this.zones.length = 0;
  }

  public getZones(): readonly FishingZoneDef[] {
    return this.zones;
  }

  /**
   * Evaluates whether a player at (x, z) facing `yawRad` (where yaw=0 faces -Z)
   * is in a valid fishing spot facing open water.
   */
  public evaluate(x: number, z: number, yawRad: number): FishingZoneCheck {
    // Player forward direction in Three.js standard: yaw=0 -> (0, 0, -1)
    const fwdX = -Math.sin(yawRad);
    const fwdZ = -Math.cos(yawRad);

    let bestZone: FishingZoneDef | null = null;
    let bestDot = -2;
    let anyZone: FishingZoneDef | null = null;

    for (const zone of this.zones) {
      if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
        if (!anyZone) anyZone = zone;
        const dot = fwdX * zone.waterDirX + fwdZ * zone.waterDirZ;
        if (dot > bestDot) {
          bestDot = dot;
          bestZone = zone;
        }
      }
    }

    const chosen = bestZone ?? anyZone;
    if (!chosen) {
      return {
        inZone: false,
        facingWater: false,
        canFish: false,
        zone: null,
        recommendedYawRad: yawRad,
        waterDepthM: 0,
        maxCastRangeM: 0,
      };
    }

    const facingWater = bestDot >= chosen.minFacingDot;
    const recommendedYawRad = Math.atan2(-chosen.waterDirX, -chosen.waterDirZ);

    return {
      inZone: true,
      facingWater,
      canFish: facingWater,
      zone: chosen,
      recommendedYawRad,
      waterDepthM: chosen.baseDepthM,
      maxCastRangeM: chosen.maxCastRangeM,
    };
  }

  /**
   * Estimates water depth at any world (x, z) point in Blue Harbor.
   * Shallow near stone quay/shore, medium in harbor basin, deep north of breakwater/pier.
   */
  public sampleHarborWaterDepth(x: number, z: number): number {
    // Quay shoreline sits around z = 12
    const distFromQuay = Math.max(0, 12 - z);
    const distFromBreakwater = x < -26 && z > -36 ? Math.max(0, x + 26) : 20;
    const shoreFactor = Math.min(distFromQuay, distFromBreakwater + 4);

    if (z < -22) {
      return Math.min(18, 6.5 + (-22 - z) * 0.18);
    }
    if (shoreFactor < 3) {
      return 1.2 + shoreFactor * 0.45;
    }
    return Math.min(7.5, 2.2 + distFromQuay * 0.14);
  }
}
