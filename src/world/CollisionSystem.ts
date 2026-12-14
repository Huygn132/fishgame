export interface WalkableRect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  elevationY: number;
}

export interface ObstacleBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ObstacleCircle {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface CollisionResolution {
  x: number;
  y: number;
  z: number;
  collided: boolean;
  regionId: string;
}

/**
 * Pure-TS spatial collision and walkable-surface system for harbor/river/island maps.
 * Guarantees the player stays on solid docks, quays, and paths without falling into deep water.
 */
export class CollisionSystem {
  private readonly walkableRects: WalkableRect[] = [];
  private readonly obstacleBoxes: ObstacleBox[] = [];
  private readonly obstacleCircles: ObstacleCircle[] = [];
  private safeSpawn: { x: number; y: number; z: number } = { x: 0, y: 1.5, z: 13.5 };
  private readonly playerRadius: number;

  constructor(playerRadius = 0.42) {
    this.playerRadius = playerRadius;
  }

  public setSafeSpawn(x: number, y: number, z: number): void {
    this.safeSpawn = { x, y, z };
  }

  public getSafeSpawn(): { x: number; y: number; z: number } {
    return { ...this.safeSpawn };
  }

  public addWalkableRect(rect: WalkableRect): void {
    this.walkableRects.push(rect);
  }

  public addObstacleBox(box: ObstacleBox): void {
    this.obstacleBoxes.push(box);
  }

  public addObstacleCircle(circle: ObstacleCircle): void {
    this.obstacleCircles.push(circle);
  }

  public clear(): void {
    this.walkableRects.length = 0;
    this.obstacleBoxes.length = 0;
    this.obstacleCircles.length = 0;
  }

  /**
   * Returns the highest walkable surface under (x, z), or null if over water/void.
   * When `margin > 0`, checks that a circular footprint of radius `margin` around (x, z)
   * remains completely covered by the union of all walkable rects (allowing seamless
   * walking across abutting or overlapping docks/ramps/piers).
   */
  public findWalkableAt(x: number, z: number, margin = 0): WalkableRect | null {
    let best: WalkableRect | null = null;
    for (const rect of this.walkableRects) {
      if (x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ) {
        if (!best || rect.elevationY > best.elevationY) {
          best = rect;
        }
      }
    }
    if (!best || margin <= 0) {
      return best;
    }

    // Fast-path: if completely inside a single rect with margin, skip perimeter checks
    if (
      x >= best.minX + margin &&
      x <= best.maxX - margin &&
      z >= best.minZ + margin &&
      z <= best.maxZ - margin
    ) {
      return best;
    }

    const diag = margin * 0.7071;
    const samples: ReadonlyArray<[number, number]> = [
      [x + margin, z],
      [x - margin, z],
      [x, z + margin],
      [x, z - margin],
      [x + diag, z + diag],
      [x - diag, z + diag],
      [x + diag, z - diag],
      [x - diag, z - diag],
    ];

    for (const [sx, sz] of samples) {
      if (!this.containsAnyRect(sx, sz)) {
        return null;
      }
    }
    return best;
  }

  private containsAnyRect(x: number, z: number): boolean {
    for (const rect of this.walkableRects) {
      if (x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ) {
        return true;
      }
    }
    return false;
  }

  /**
   * Resolves desired movement from (prevX, prevZ) to (nextX, nextZ), sliding cleanly
   * along obstacles and dock/quay edges without ever stepping into deep water.
   */
  public resolveMovement(
    prevX: number,
    prevZ: number,
    nextX: number,
    nextZ: number,
  ): CollisionResolution {
    let rx = nextX;
    let rz = nextZ;
    let collided = false;

    // 1. Push out of circular obstacles (lighthouse, bollards, lamp posts, NPCs)
    for (const circle of this.obstacleCircles) {
      const dx = rx - circle.x;
      const dz = rz - circle.z;
      const minDist = circle.radius + this.playerRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        collided = true;
        const dist = Math.sqrt(distSq);
        if (dist > 1e-5) {
          const push = (minDist - dist) / dist;
          rx += dx * push;
          rz += dz * push;
        } else {
          rx = circle.x + minDist;
        }
      }
    }

    // 2. Push out of rectangular obstacles (buildings, stalls, boats)
    for (const box of this.obstacleBoxes) {
      const minX = box.minX - this.playerRadius;
      const maxX = box.maxX + this.playerRadius;
      const minZ = box.minZ - this.playerRadius;
      const maxZ = box.maxZ + this.playerRadius;

      if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
        collided = true;
        const penLeft = rx - minX;
        const penRight = maxX - rx;
        const penTop = rz - minZ;
        const penBottom = maxZ - rz;
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);

        if (minPen === penLeft) rx = minX;
        else if (minPen === penRight) rx = maxX;
        else if (minPen === penTop) rz = minZ;
        else rz = maxZ;
      }
    }

    // 3. Enforce walkable surface boundaries with smooth axis-separated sliding
    const margin = this.playerRadius * 0.55;
    let region = this.findWalkableAt(rx, rz, margin);
    if (!region) {
      collided = true;
      const slideX = this.findWalkableAt(rx, prevZ, margin);
      const slideZ = this.findWalkableAt(prevX, rz, margin);

      if (slideX && !slideZ) {
        rz = prevZ;
        region = slideX;
      } else if (slideZ && !slideX) {
        rx = prevX;
        region = slideZ;
      } else {
        const prevRegion = this.findWalkableAt(prevX, prevZ, margin);
        if (prevRegion) {
          rx = prevX;
          rz = prevZ;
          region = prevRegion;
        } else {
          // Recover to nearest walkable point or safe spawn
          const recovered = this.clampToNearestWalkable(rx, rz, margin);
          rx = recovered.x;
          rz = recovered.z;
          region = recovered.region;
        }
      }
    }

    if (!region) {
      return {
        x: this.safeSpawn.x,
        y: this.safeSpawn.y,
        z: this.safeSpawn.z,
        collided: true,
        regionId: 'safe_spawn',
      };
    }

    return {
      x: rx,
      y: region.elevationY,
      z: rz,
      collided,
      regionId: region.id,
    };
  }

  private clampToNearestWalkable(
    x: number,
    z: number,
    margin: number,
  ): { x: number; z: number; region: WalkableRect | null } {
    let bestRect: WalkableRect | null = null;
    let bestX = this.safeSpawn.x;
    let bestZ = this.safeSpawn.z;
    let bestDistSq = Number.POSITIVE_INFINITY;

    for (const rect of this.walkableRects) {
      const cx = Math.max(rect.minX + margin, Math.min(rect.maxX - margin, x));
      const cz = Math.max(rect.minZ + margin, Math.min(rect.maxZ - margin, z));
      const dx = cx - x;
      const dz = cz - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestRect = rect;
        bestX = cx;
        bestZ = cz;
      }
    }

    return { x: bestX, z: bestZ, region: bestRect };
  }
}
