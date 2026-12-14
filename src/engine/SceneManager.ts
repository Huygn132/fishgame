import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import {
  configureShadowQuality,
  type SceneLightingRig,
} from '../world/lightingAndStyle';

export interface SceneManagerOptions {
  canvas: HTMLCanvasElement;
  events: EventBus;
}

export type ShadowQuality = 'low' | 'medium' | 'high';

/**
 * Manages the Three.js WebGLRenderer, scene, camera, lighting rig, and render loop.
 */
export class SceneManager {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly dirLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly ambientLight: THREE.AmbientLight;

  private readonly events: EventBus;
  private readonly clock = new THREE.Clock();
  private readonly updateHooks = new Set<(dt: number, elapsed: number) => void>();

  private rafId: number | null = null;
  private disposed = false;
  private elapsedTime = 0;

  private readonly onResizeBound = (): void => {
    this.handleResize();
  };

  constructor(options: SceneManagerOptions) {
    this.events = options.events;

    THREE.ColorManagement.enabled = true;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8ecae6);
    this.scene.fog = new THREE.FogExp2(0xc7e5f5, 0.0022);

    const width = options.canvas.clientWidth || window.innerWidth || 1280;
    const height = options.canvas.clientHeight || window.innerHeight || 720;

    this.camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 600);
    this.camera.position.set(0, 5.2, 19);

    this.renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.hemiLight = new THREE.HemisphereLight(0x9bd4f5, 0x5c6f68, 0.95);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xe6f2fa, 0.22);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xfff6e0, 2.3);
    this.dirLight.position.set(35, 42, 24);
    this.dirLight.castShadow = true;
    configureShadowQuality(this.dirLight, 'high');
    this.scene.add(this.dirLight);

    window.addEventListener('resize', this.onResizeBound);
  }

  public getLightingRig(): SceneLightingRig {
    return {
      scene: this.scene,
      dirLight: this.dirLight,
      hemiLight: this.hemiLight,
      ambientLight: this.ambientLight,
      renderer: this.renderer,
    };
  }

  public setShadowQuality(quality: ShadowQuality): void {
    configureShadowQuality(this.dirLight, quality);
    if (this.dirLight.shadow.map) {
      this.dirLight.shadow.map.dispose();
      this.dirLight.shadow.map = null;
    }
  }

  public setPixelRatioCap(cap: number): void {
    const safeCap = Math.max(1, Math.min(2, cap));
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, safeCap));
  }

  public onUpdate(hook: (dt: number, elapsed: number) => void): () => void {
    this.updateHooks.add(hook);
    return () => {
      this.updateHooks.delete(hook);
    };
  }

  public start(): void {
    if (this.rafId !== null || this.disposed) return;
    this.clock.start();
    this.events.emit('engine:ready', { timestamp: Date.now() });

    const loop = (): void => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.1);
      this.elapsedTime += dt;

      for (const hook of this.updateHooks) {
        hook(dt, this.elapsedTime);
      }

      this.events.emit('engine:tick', { dt, elapsed: this.elapsedTime });
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public handleResize(): void {
    const canvas = this.renderer.domElement;
    const parent = canvas.parentElement;
    const width = parent?.clientWidth || window.innerWidth || 1280;
    const height = parent?.clientHeight || window.innerHeight || 720;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.events.emit('engine:resize', { width, height });
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    window.removeEventListener('resize', this.onResizeBound);
    this.updateHooks.clear();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          for (const mat of obj.material) mat.dispose();
        } else {
          obj.material.dispose();
        }
      }
    });

    if (this.dirLight.shadow.map) {
      this.dirLight.shadow.map.dispose();
    }
    this.renderer.dispose();
  }
}
