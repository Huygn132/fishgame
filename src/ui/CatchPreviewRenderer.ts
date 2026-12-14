import * as THREE from 'three';
import {
  buildFishMesh,
  disposeObject3D,
  FishAnimator,
  type FishRig,
} from '@/assets';

/**
 * Lightweight offscreen-friendly Three.js preview renderer for CatchResultModal.
 * Gracefully degrades (returns false) if WebGL is unavailable.
 */
export class CatchPreviewRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly animator = new FishAnimator();
  private currentFish: FishRig | null = null;
  private rafId: number | null = null;
  private lastTime = 0;
  private elapsedSec = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.camera = new THREE.PerspectiveCamera(36, 320 / 220, 0.05, 25);
    this.camera.position.set(0.85, 0.28, 1.05);
    this.camera.lookAt(0, 0, 0);

    const hemi = new THREE.HemisphereLight(0xd9f2ff, 0x163854, 1.2);
    const key = new THREE.DirectionalLight(0xfff4de, 2.0);
    key.position.set(2.5, 3.2, 2.5);
    const rim = new THREE.DirectionalLight(0x69c7e0, 0.9);
    rim.position.set(-2.5, 1.0, -2.0);
    this.scene.add(hemi, key, rim);
  }

  private ensureRenderer(): boolean {
    if (this.renderer) return true;
    try {
      const r = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
      r.outputColorSpace = THREE.SRGBColorSpace;
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.setSize(320, 220, false);
      this.renderer = r;
      return true;
    } catch {
      this.renderer = null;
      return false;
    }
  }

  showSpecies(speciesId: string, lengthCm: number): boolean {
    if (!this.ensureRenderer() || !this.renderer) {
      return false;
    }

    this.clearMesh();
    const fish = buildFishMesh({ speciesId, lengthCm });

    // Normalize preview scale so both 15cm Aji and 220cm Tuna frame nicely
    const box = new THREE.Box3().setFromObject(fish.root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.1);
    const targetSize = 1.05;
    const scale = targetSize / maxDim;
    fish.root.scale.setScalar(scale);

    const center = new THREE.Vector3();
    box.getCenter(center);
    fish.root.position.sub(center.multiplyScalar(scale));

    this.scene.add(fish.root);
    this.currentFish = fish;

    this.startLoop();
    return true;
  }

  private clearMesh(): void {
    if (this.currentFish) {
      this.scene.remove(this.currentFish.root);
      disposeObject3D(this.currentFish.root, false);
      this.currentFish = null;
    }
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    this.elapsedSec = 0;
    const tick = (now: number): void => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.elapsedSec += dt;

      if (this.currentFish && this.renderer) {
        this.currentFish.root.rotation.y += dt * 0.55;
        this.animator.update(this.currentFish, 'held', this.elapsedSec, 0.45);
        this.renderer.render(this.scene, this.camera);
        this.rafId = window.requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  stop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.clearMesh();
  }

  dispose(): void {
    this.stop();
    this.renderer?.dispose();
    this.renderer = null;
  }
}
