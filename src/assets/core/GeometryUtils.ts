import * as THREE from 'three';

/**
 * Cross-section ring definition for lofted stylized low-poly meshes (fish, hulls, lures).
 * Positioned along local Z axis (`z`), elliptical radii (`rx`, `ry`), and vertical shift (`yOffset`).
 */
export interface LoftSection {
  readonly z: number;
  readonly rx: number;
  readonly ry: number;
  readonly yOffset?: number;
  /** Optional asymmetry shift on X (used for flatfish or custom curves). */
  readonly xOffset?: number;
}

export type LoftVertexColorFn = (
  u: number,
  angleRad: number,
  ny: number,
  nx: number,
  outColor: THREE.Color
) => void;

/**
 * Generates a closed, UV-mapped, smooth-shaded or faceted lofted BufferGeometry
 * from an ordered sequence of cross-sections along the Z axis.
 * `sections` should go from front (+Z) to back (-Z) or vice-versa consistently.
 */
export function createLoftedGeometry(
  sections: readonly LoftSection[],
  radialSegments = 10,
  vertexColorFn?: LoftVertexColorFn
): THREE.BufferGeometry {
  if (sections.length < 2) {
    throw new Error('createLoftedGeometry requires at least 2 sections.');
  }

  const ringCount = sections.length;
  const cols = radialSegments + 1;
  const vertexCount = ringCount * cols;

  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const colors = vertexColorFn ? new Float32Array(vertexCount * 3) : null;
  const tempColor = new THREE.Color();

  for (let i = 0; i < ringCount; i++) {
    const sec = sections[i]!;
    const u = i / (ringCount - 1);
    const yOff = sec.yOffset ?? 0;
    const xOff = sec.xOffset ?? 0;

    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const angle = v * Math.PI * 2;
      // Angle 0 at top (+Y), going clockwise around Z so normals face outward cleanly
      const nx = Math.sin(angle);
      const ny = Math.cos(angle);

      const idx = i * cols + j;
      const pIdx = idx * 3;
      positions[pIdx] = xOff + nx * sec.rx;
      positions[pIdx + 1] = yOff + ny * sec.ry;
      positions[pIdx + 2] = sec.z;

      const uvIdx = idx * 2;
      uvs[uvIdx] = u;
      uvs[uvIdx + 1] = v;

      if (colors && vertexColorFn) {
        vertexColorFn(u, angle, ny, nx, tempColor);
        colors[pIdx] = tempColor.r;
        colors[pIdx + 1] = tempColor.g;
        colors[pIdx + 2] = tempColor.b;
      }
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);

      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) {
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a tapered low-poly limb segment pivoted at (0, 0, 0) at the top joint,
 * extending downward to y = -length. Avoids bare cube limbs on characters.
 */
export function createTaperedLimbGeometry(
  topRadius: number,
  bottomRadius: number,
  length: number,
  radialSegments = 8
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, length, radialSegments, 1);
  geo.translate(0, -length * 0.5, 0);
  return geo;
}

/**
 * Creates a 2D polygon extruded along Z (or thin thickness) for stylized low-poly fins,
 * signs, boat rudders, or roof gables. Centered along thickness axis.
 */
export function createExtrudedPolygonGeometry(
  points: ReadonlyArray<readonly [number, number]>,
  thickness: number,
  bevel = false
): THREE.BufferGeometry {
  if (points.length < 3) {
    throw new Error('createExtrudedPolygonGeometry requires at least 3 points.');
  }
  const shape = new THREE.Shape();
  const first = points[0]!;
  shape.moveTo(first[0], first[1]);
  for (let i = 1; i < points.length; i++) {
    const pt = points[i]!;
    shape.lineTo(pt[0], pt[1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel,
    bevelThickness: bevel ? thickness * 0.18 : 0,
    bevelSize: bevel ? thickness * 0.18 : 0,
    bevelSegments: bevel ? 1 : 0,
    curveSegments: 4,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

/**
 * Deterministic pseudo-random generator for organic rock/foliage jitter.
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Displaces shared vertices identically by position hash so faceted low-poly rocks
 * and canopies stay watertight without seam cracks.
 */
export function jitterVerticesWatertight(
  geometry: THREE.BufferGeometry,
  amountX: number,
  amountY: number,
  amountZ: number,
  seed = 1337
): THREE.BufferGeometry {
  const pos = geometry.attributes.position;
  if (!pos) return geometry;

  const rand = mulberry32(seed);
  const offsetMap = new Map<string, readonly [number, number, number]>();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${Math.round(x * 1000)}_${Math.round(y * 1000)}_${Math.round(z * 1000)}`;
    let off = offsetMap.get(key);
    if (!off) {
      off = [
        (rand() * 2 - 1) * amountX,
        (rand() * 2 - 1) * amountY,
        (rand() * 2 - 1) * amountZ,
      ];
      offsetMap.set(key, off);
    }
    pos.setXYZ(i, x + off[0], y + off[1], z + off[2]);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Applies a vertical gradient vertex color attribute (e.g. tidal darkening on rocks/pilings).
 */
export function applyVerticalVertexGradient(
  geometry: THREE.BufferGeometry,
  bottomColorHex: number,
  topColorHex: number,
  minY: number,
  maxY: number
): THREE.BufferGeometry {
  const pos = geometry.attributes.position;
  if (!pos) return geometry;

  const cBot = new THREE.Color(bottomColorHex);
  const cTop = new THREE.Color(topColorHex);
  const cOut = new THREE.Color();
  const colors = new Float32Array(pos.count * 3);
  const span = Math.max(0.001, maxY - minY);

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.min(1, Math.max(0, (y - minY) / span));
    cOut.copy(cBot).lerp(cTop, t);
    colors[i * 3] = cOut.r;
    colors[i * 3 + 1] = cOut.g;
    colors[i * 3 + 2] = cOut.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/**
 * Sets castShadow & receiveShadow recursively on a generated asset root.
 */
export function enableShadows(
  root: THREE.Object3D,
  cast = true,
  receive = true
): THREE.Object3D {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = cast;
      obj.receiveShadow = receive;
    }
  });
  return root;
}
