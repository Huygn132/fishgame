import * as THREE from 'three';
import type { LocationId } from '../core/GameEvents';
import { ART_PALETTE } from './lightingAndStyle';

export interface CoastalWaterOptions {
  size?: number;
  segments?: number;
}

interface SplashRipple {
  x: number;
  z: number;
  age: number;
  maxAge: number;
  maxRadius: number;
}

/**
 * Stylized low-poly coastal water surface with wind-driven wave octaves,
 * depth-based color gradient, shore/pier foam accents, and cast splash rings.
 */
export class CoastalWater {
  public readonly mesh: THREE.Mesh;
  public readonly splashGroup: THREE.Group;

  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly uniforms: {
    uTime: { value: number };
    uWindSpeed: { value: number };
    uWindDir: { value: THREE.Vector2 };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uShallowColor: { value: THREE.Color };
    uDeepColor: { value: THREE.Color };
    uFoamColor: { value: THREE.Color };
    uFogColor: { value: THREE.Color };
    uFogDensity: { value: number };
    uWaveAmpScale: { value: number };
    uShoreFoamStrength: { value: number };
    uMapMode: { value: number };
  };

  private readonly ripples: SplashRipple[] = [];
  private readonly ripplePool: THREE.Mesh[] = [];
  private readonly rippleGeometry: THREE.RingGeometry;
  private elapsedTime = 0;
  private windSpeed = 3.0;
  private windDirX = 0.7;
  private windDirZ = 0.7;
  private waveAmpScale = 1.0;

  constructor(options: CoastalWaterOptions = {}) {
    const size = options.size ?? 380;
    const segments = options.segments ?? 96;

    this.geometry = new THREE.PlaneGeometry(size, size, segments, segments);
    this.geometry.rotateX(-Math.PI / 2);

    this.uniforms = {
      uTime: { value: 0 },
      uWindSpeed: { value: 3.0 },
      uWindDir: { value: new THREE.Vector2(0.7, 0.7) },
      uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      uSunColor: { value: new THREE.Color(0xfff6e0) },
      uShallowColor: { value: new THREE.Color(ART_PALETTE.seaShallow) },
      uDeepColor: { value: new THREE.Color(ART_PALETTE.seaDeep) },
      uFoamColor: { value: new THREE.Color(ART_PALETTE.waterFoam) },
      uFogColor: { value: new THREE.Color(0xc7e5f5) },
      uFogDensity: { value: 0.0022 },
      uWaveAmpScale: { value: 1.0 },
      uShoreFoamStrength: { value: 0.72 },
      uMapMode: { value: 0.0 },
    };

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uWindSpeed;
        uniform vec2 uWindDir;
        uniform float uWaveAmpScale;

        varying vec3 vWorldPos;
        varying float vWaveHeight;
        varying float vFoamHint;

        float waveOctave(vec2 p, vec2 dir, float freq, float speed, float amp) {
          return sin(dot(p, dir) * freq + uTime * speed) * amp;
        }

        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          float ampScale = clamp(0.45 + uWindSpeed * 0.12, 0.4, 1.65) * uWaveAmpScale;

          vec2 d1 = normalize(uWindDir);
          vec2 d2 = normalize(vec2(-uWindDir.y, uWindDir.x) + uWindDir * 0.35);
          vec2 d3 = normalize(vec2(0.42, -0.91));

          float h1 = waveOctave(worldPos.xz, d1, 0.16, 1.6, 0.11 * ampScale);
          float h2 = waveOctave(worldPos.xz, d2, 0.27, 2.1, 0.06 * ampScale);
          float h3 = waveOctave(worldPos.xz, d3, 0.43, 2.7, 0.03 * ampScale);

          float totalH = h1 + h2 + h3;
          worldPos.y += totalH;

          vWorldPos = worldPos.xyz;
          vWaveHeight = totalH;
          vFoamHint = smoothstep(0.08 * ampScale, 0.20 * ampScale, totalH);

          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uShallowColor;
        uniform vec3 uDeepColor;
        uniform vec3 uFoamColor;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uWaveAmpScale;
        uniform float uShoreFoamStrength;
        uniform float uMapMode;

        varying vec3 vWorldPos;
        varying float vWaveHeight;
        varying float vFoamHint;

        float boxDist(vec2 p, vec2 center, vec2 halfSize) {
          vec2 d = max(abs(p - center) - halfSize, 0.0);
          return length(d);
        }

        void main() {
          // Estimate screen-space stylized facet/wave normal
          vec3 dx = dFdx(vWorldPos);
          vec3 dy = dFdy(vWorldPos);
          vec3 normal = normalize(cross(dy, dx));
          if (normal.y < 0.0) normal = -normal;

          float shoreDist = 30.0;
          if (uMapMode < 0.5) {
            // Blue Harbor: stone quay (z >= 12) + west breakwater peninsula
            float distQuay = max(0.0, 12.0 - vWorldPos.z);
            float distBreakwater = boxDist(vWorldPos.xz, vec2(-31.5, -11.0), vec2(4.5, 23.0));
            shoreDist = min(distQuay, distBreakwater);
          } else if (uMapMode < 1.5) {
            // Silver River: south bank (z >= 10.6), north bank (z <= -16.4), middle sandbar
            float distSouth = max(0.0, 10.6 - vWorldPos.z);
            float distNorth = max(0.0, vWorldPos.z + 16.4);
            float distSandbar = boxDist(vWorldPos.xz, vec2(11.5, 7.0), vec2(7.5, 3.8));
            shoreDist = min(min(distSouth, distNorth), distSandbar);
          } else {
            // Emerald Island: crescent beach + east deep-water cape & abyss headland
            float distBeach = boxDist(vWorldPos.xz, vec2(0.0, 14.0), vec2(27.0, 8.0));
            float distCape = boxDist(vWorldPos.xz, vec2(22.0, -2.5), vec2(7.2, 16.5));
            shoreDist = min(distBeach, distCape);
          }
          float depthT = clamp(shoreDist / 24.0, 0.0, 1.0);

          vec3 baseWater = mix(uShallowColor, uDeepColor, smoothstep(0.0, 1.0, depthT));

          // Subtle wave crest brightening + shoreline foam band
          float shoreWave = sin(vWorldPos.x * 0.45 + uTime * 2.2) * 0.35;
          float shoreFoam = 1.0 - smoothstep(0.3, 2.2 + shoreWave, shoreDist);
          float crestFoam = vFoamHint * 0.28;
          float foamMask = clamp(shoreFoam * uShoreFoamStrength + crestFoam, 0.0, 0.85);

          // Crisp stylized sun specular & Fresnel sky bounce
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 halfDir = normalize(normalize(uSunDir) + viewDir);
          float spec = pow(max(dot(normal, halfDir), 0.0), 48.0);
          float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0) * 0.32;

          vec3 litWater = baseWater + uSunColor * spec * 0.55 + vec3(0.55, 0.80, 0.92) * fresnel;
          vec3 finalColor = mix(litWater, uFoamColor, foamMask);

          // Exponential fog matching scene FogExp2
          float distCam = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * distCam * distCam);
          finalColor = mix(finalColor, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(finalColor, 0.95);
        }
      `,
      transparent: true,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'Env_CoastalWater';
    this.mesh.receiveShadow = true;

    this.splashGroup = new THREE.Group();
    this.splashGroup.name = 'Env_WaterRipples';
    this.rippleGeometry = new THREE.RingGeometry(0.28, 0.42, 20);
    this.rippleGeometry.rotateX(-Math.PI / 2);

    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: ART_PALETTE.waterFoam,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(this.rippleGeometry, mat);
      ring.visible = false;
      this.splashGroup.add(ring);
      this.ripplePool.push(ring);
    }
  }

  public spawnSplash(x: number, z: number, intensity = 0.7): void {
    const clamped = Math.max(0.25, Math.min(1.5, intensity));
    this.ripples.push({
      x,
      z,
      age: 0,
      maxAge: 0.9 + clamped * 0.45,
      maxRadius: 1.2 + clamped * 2.1,
    });
    if (this.ripples.length > this.ripplePool.length) {
      this.ripples.shift();
    }
  }

  public setAtmosphere(params: {
    shallowColor: THREE.Color;
    deepColor: THREE.Color;
    sunColor: THREE.Color;
    sunPosition: THREE.Vector3;
    fogColor: THREE.Color;
    fogDensity: number;
    windSpeedMps: number;
    windDirectionDeg: number;
    tideHeightM?: number;
    foamColor?: number;
    waveAmplitudeScale?: number;
    shoreFoamStrength?: number;
    locationId?: LocationId;
  }): void {
    this.uniforms.uShallowColor.value.copy(params.shallowColor);
    this.uniforms.uDeepColor.value.copy(params.deepColor);
    this.uniforms.uSunColor.value.copy(params.sunColor);
    this.uniforms.uSunDir.value.copy(params.sunPosition).normalize();
    this.uniforms.uFogColor.value.copy(params.fogColor);
    this.uniforms.uFogDensity.value = params.fogDensity;
    if (params.foamColor !== undefined) {
      this.uniforms.uFoamColor.value.setHex(params.foamColor);
    }
    if (params.waveAmplitudeScale !== undefined) {
      this.waveAmpScale = params.waveAmplitudeScale;
      this.uniforms.uWaveAmpScale.value = params.waveAmplitudeScale;
    }
    if (params.shoreFoamStrength !== undefined) {
      this.uniforms.uShoreFoamStrength.value = params.shoreFoamStrength;
    }
    if (params.locationId !== undefined) {
      this.uniforms.uMapMode.value =
        params.locationId === 'silver_river' ? 1.0 : params.locationId === 'emerald_island' ? 2.0 : 0.0;
    }

    this.windSpeed = params.windSpeedMps;
    const rad = (params.windDirectionDeg * Math.PI) / 180;
    this.windDirX = Math.sin(rad);
    this.windDirZ = Math.cos(rad);
    this.uniforms.uWindSpeed.value = this.windSpeed;
    this.uniforms.uWindDir.value.set(this.windDirX, this.windDirZ);

    if (params.tideHeightM !== undefined) {
      this.mesh.position.y = params.tideHeightM;
    }
  }

  public sampleWaveHeight(x: number, z: number): number {
    const t = this.elapsedTime;
    const ampScale = Math.max(0.4, Math.min(1.65, 0.45 + this.windSpeed * 0.12)) * this.waveAmpScale;
    const len = Math.hypot(this.windDirX, this.windDirZ) || 1;
    const d1x = this.windDirX / len;
    const d1z = this.windDirZ / len;

    const h1 = Math.sin((x * d1x + z * d1z) * 0.16 + t * 1.6) * 0.11 * ampScale;
    const h2 = Math.sin((x * -d1z + z * d1x) * 0.27 + t * 2.1) * 0.06 * ampScale;
    return this.mesh.position.y + h1 + h2;
  }

  public update(dt: number): void {
    this.elapsedTime += dt;
    this.uniforms.uTime.value = this.elapsedTime;

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      if (!r) continue;
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.ripples.splice(i, 1);
      }
    }

    for (let i = 0; i < this.ripplePool.length; i++) {
      const ring = this.ripplePool[i];
      if (!ring) continue;
      const ripple = this.ripples[i];
      const mat = ring.material as THREE.MeshBasicMaterial;
      if (!ripple) {
        ring.visible = false;
        mat.opacity = 0;
        continue;
      }

      const progress = ripple.age / ripple.maxAge;
      const scale = 0.5 + progress * ripple.maxRadius;
      ring.visible = true;
      ring.position.set(ripple.x, this.sampleWaveHeight(ripple.x, ripple.z) + 0.04, ripple.z);
      ring.scale.set(scale, 1, scale);
      mat.opacity = (1 - progress) * 0.65;
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.rippleGeometry.dispose();
    for (const ring of this.ripplePool) {
      (ring.material as THREE.Material).dispose();
    }
  }
}
