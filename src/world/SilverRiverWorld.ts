import * as THREE from 'three';
import {
  BaitfishSchool,
  animateBoatBob,
  animateNpcIdle,
  buildBambooCluster,
  buildBench,
  buildBroadleafTree,
  buildCoastalRock,
  buildCoastalRocksInstanced,
  buildCoolerBox,
  buildNoticeSign,
  buildNpcRig,
  buildRiverBridge,
  buildRiverBush,
  buildRiverCulvert,
  buildRiverReeds,
  buildRowingSkiff,
  buildStreetlight,
  getConcreteTexture,
  type CharacterRig,
  type StreetlightRig,
} from '../assets';
import type { CollisionSystem } from './CollisionSystem';
import type { CoastalWater } from './CoastalWater';
import type { FishingZoneSystem } from './FishingZoneSystem';
import type { InteractableSpot } from './BlueHarborWorld';
import { ART_PALETTE } from './lightingAndStyle';

/**
 * Map 02: Silver River (Yodogawa-inspired river valley).
 * Uses procedural RiverProps (buildRiverBridge, buildRiverCulvert, buildRiverBush, buildBambooCluster),
 * riverbanks, sandbar, walking trail, flowing current foam streaks, and solid collision/zone bounds.
 */
export class SilverRiverWorld {
  public readonly root = new THREE.Group();
  public readonly interactables: InteractableSpot[] = [];

  private readonly streetlights: StreetlightRig[] = [];
  private readonly lanternLights: THREE.PointLight[] = [];
  private readonly baitfishSchools: BaitfishSchool[] = [];
  private readonly npcs: Array<{ rig: CharacterRig; phaseOffset: number }> = [];
  private readonly floatingSkiffs: Array<{ obj: THREE.Object3D; x: number; z: number; phase: number }> = [];
  private readonly currentFoamStreaks: THREE.Mesh[] = [];
  private elapsedTime = 0;

  constructor(
    private readonly collision: CollisionSystem,
    private readonly fishingZones: FishingZoneSystem,
    private readonly water: CoastalWater,
  ) {
    this.root.name = 'Env_SilverRiver';
    this.buildWorld();
  }

  public activate(): void {
    this.collision.clear();
    this.fishingZones.clear();
    this.registerCollisions();
    this.registerFishingZones();
  }

  private buildWorld(): void {
    const grassMat = new THREE.MeshStandardMaterial({
      color: ART_PALETTE.foliageSun,
      roughness: 0.92,
      flatShading: true,
    });
    const pathMat = new THREE.MeshStandardMaterial({
      color: ART_PALETTE.sandWarm,
      roughness: 0.94,
      flatShading: true,
    });
    const wetConcreteMat = new THREE.MeshStandardMaterial({
      color: ART_PALETTE.concreteWet,
      map: getConcreteTexture(true, 4, 1),
      roughness: 0.88,
      flatShading: true,
    });

    // South & North Riverbanks + Walking Trail + Middle Sandbar
    const southBank = new THREE.Mesh(new THREE.BoxGeometry(100, 2.4, 28), grassMat);
    southBank.position.set(0, 0.0, 24);
    southBank.receiveShadow = true;
    this.root.add(southBank);

    const southTrail = new THREE.Mesh(new THREE.BoxGeometry(92, 0.14, 7.5), pathMat);
    southTrail.position.set(0, 1.18, 14.5);
    southTrail.receiveShadow = true;
    this.root.add(southTrail);

    const southEmbankment = new THREE.Mesh(new THREE.BoxGeometry(94, 1.1, 2.2), wetConcreteMat);
    southEmbankment.position.set(0, 0.48, 10.6);
    southEmbankment.receiveShadow = true;
    this.root.add(southEmbankment);

    const sandbar = new THREE.Mesh(new THREE.BoxGeometry(15, 1.35, 7.5), pathMat);
    sandbar.position.set(11.5, 0.05, 7.0);
    sandbar.receiveShadow = true;
    this.root.add(sandbar);

    const northBank = new THREE.Mesh(new THREE.BoxGeometry(100, 2.4, 26), grassMat);
    northBank.position.set(0, 0.0, -29);
    northBank.receiveShadow = true;
    this.root.add(northBank);

    const northTrail = new THREE.Mesh(new THREE.BoxGeometry(88, 0.14, 6.0), pathMat);
    northTrail.position.set(0, 1.18, -19.5);
    northTrail.receiveShadow = true;
    this.root.add(northTrail);

    // Arched Japanese Wooden Footbridge spanning river Z (-16.5 .. +11.5)
    const bridge = buildRiverBridge(28, 3.8, 'Prop_RiverBridge');
    bridge.rotation.y = Math.PI / 2;
    bridge.position.set(0, 1.25, -2.5);
    this.root.add(bridge);

    // Concrete Drainage Culvert / Sluice Gate on South Bank
    const culvert = buildRiverCulvert(4.8, 'Prop_RiverCulvert');
    culvert.position.set(-18, 0.2, 10.6);
    culvert.rotation.y = Math.PI; // Discharge face pointing -Z into river
    this.root.add(culvert);

    // Upper Rapids Boulders, Reeds, Bushes, Bamboo & Broadleaf Trees
    const rockTransforms: Array<{ position: THREE.Vector3; scale: THREE.Vector3; rotY: number }> = [];
    for (let i = 0; i < 16; i++) {
      const s = 0.65 + (i % 4) * 0.25;
      rockTransforms.push({
        position: new THREE.Vector3(-42 + i * 1.4, 0.25 + (i % 3) * 0.15, 7.5 - (i % 4) * 3.8),
        scale: new THREE.Vector3(s, s * 0.85, s),
        rotY: i * 0.8,
      });
    }
    this.root.add(buildCoastalRocksInstanced(rockTransforms));

    const midRock = buildCoastalRock(1.3, 1, 'Prop_RiverBoulder_01');
    midRock.position.set(-28, 0.2, 4.5);
    this.root.add(midRock);

    for (const [rx, rz] of [
      [-32, 9.6], [-24, 9.8], [6, 9.8], [26, 9.5], [34, 9.7], [-14, -15.5], [14, -15.5],
    ] as const) {
      const reeds = buildRiverReeds(10, 'Prop_RiverReeds');
      reeds.position.set(rx, 0.0, rz);
      this.root.add(reeds);
    }

    for (const [bx, bz, blossom] of [
      [-28, 19.5, true], [-14, 19.8, false], [9, 19.6, true], [23, 19.5, false], [-22, -21, true], [18, -21, false],
    ] as const) {
      const bush = buildRiverBush(Math.abs(bx) + 7, blossom, `Prop_RiverBush_${bx}`);
      bush.position.set(bx, 1.2, bz);
      this.root.add(bush);
    }

    for (const [bmx, bmz, seed] of [
      [-38, 22, 301], [35, 22, 307], [-35, -24, 311], [36, -23, 317],
    ] as const) {
      const bamboo = buildBambooCluster(seed, `Prop_Bamboo_${seed}`);
      bamboo.position.set(bmx, 1.2, bmz);
      this.root.add(bamboo);
    }

    const treeCoords: Array<[number, number, number, number]> = [
      [-36, 23, 1.2, 101], [-24, 24, 1.05, 103], [-11, 23, 1.15, 107],
      [14, 24, 1.1, 109], [29, 23, 1.25, 113],
      [-30, -24, 1.2, 127], [-12, -25, 1.1, 131], [16, -24, 1.15, 137], [32, -25, 1.05, 139],
    ];
    for (const [tx, tz, sc, seed] of treeCoords) {
      const tree = buildBroadleafTree(seed, sc, `Prop_RiverTree_${seed}`);
      tree.position.set(tx, 1.18, tz);
      this.root.add(tree);
    }

    const skiff1 = buildRowingSkiff('Prop_RiverSkiff_01');
    skiff1.position.set(22, 0, 7.2);
    skiff1.rotation.y = 0.4;
    this.root.add(skiff1);
    this.floatingSkiffs.push({ obj: skiff1, x: 22, z: 7.2, phase: 0.4 });

    const streakGeo = new THREE.PlaneGeometry(3.4, 0.32);
    streakGeo.rotateX(-Math.PI / 2);
    const streakMat = new THREE.MeshBasicMaterial({
      color: ART_PALETTE.waterFoam,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    for (let i = 0; i < 14; i++) {
      const streak = new THREE.Mesh(streakGeo, streakMat);
      streak.position.set(-36 + i * 5.8, 0.04, -10 + ((i * 5) % 16));
      this.root.add(streak);
      this.currentFoamStreaks.push(streak);
    }

    for (const [sx, sz] of [[-18, 4.5], [12, 1.5], [28, 3.0]] as const) {
      const school = new BaitfishSchool({
        count: 42,
        radius: 2.0,
        depthY: -0.22,
        center: new THREE.Vector3(sx, 0, sz),
      });
      this.root.add(school.mesh);
      this.baitfishSchools.push(school);
    }

    // NPCs, Signage, Benches & Streetlamps
    const kenji = buildNpcRig('tourist_angler');
    kenji.root.position.set(5.2, 1.2, 13.5);
    kenji.root.rotation.y = Math.PI;
    this.root.add(kenji.root);
    this.npcs.push({ rig: kenji, phaseOffset: 0.8 });
    this.interactables.push({
      id: 'npc_kenji',
      type: 'npc',
      labelVi: 'Ngư Phủ Kenji (Bí quyết Sông Bạc)',
      x: 5.2,
      y: 1.2,
      z: 13.5,
      radius: 2.6,
    });

    const travelBoard = buildNoticeSign(
      'silver-river-map',
      'BẢN ĐỒ SÔNG BẠC',
      'Ghềnh Đá • Bãi Cát • Hạ Lưu',
      'Prop_RiverTravelBoard',
    );
    travelBoard.position.set(-6.5, 1.2, 14.2);
    this.root.add(travelBoard);
    this.interactables.push({
      id: 'travel_board',
      type: 'travel',
      labelVi: 'Bản đồ Khu vực (Chuyển bến câu)',
      x: -6.5,
      y: 1.2,
      z: 14.2,
      radius: 2.5,
    });

    const cooler = buildCoolerBox(0x3a9e9c, 'Prop_RiverCooler');
    cooler.position.set(11.5, 0.72, 8.2);
    this.root.add(cooler);

    for (const bx of [-11, 16]) {
      const bench = buildBench(`Prop_RiverBench_${bx}`);
      bench.position.set(bx, 1.2, 14.0);
      this.root.add(bench);
    }

    for (const [idx, lx] of [-22, -6, 8, 26].entries()) {
      const lamp = buildStreetlight(`Prop_RiverLamp_${idx}`);
      lamp.root.position.set(lx, 1.2, 12.2);
      lamp.root.rotation.y = Math.PI;
      this.root.add(lamp.root);
      this.streetlights.push(lamp);

      const point = new THREE.PointLight(0xffbe5c, 0, 14, 2);
      point.position.set(lx, 4.5, 11.7);
      this.root.add(point);
      this.lanternLights.push(point);
    }
  }

  private registerCollisions(): void {
    this.collision.setSafeSpawn(0, 1.2, 14.6);

    this.collision.addWalkableRect({ id: 'sr_south_bank', minX: -42, maxX: 42, minZ: 10.6, maxZ: 21.0, elevationY: 1.2 });
    this.collision.addWalkableRect({ id: 'sr_sandbar', minX: 4.5, maxX: 18.5, minZ: 3.6, maxZ: 10.8, elevationY: 0.72 });
    this.collision.addWalkableRect({ id: 'sr_bridge_deck', minX: -1.75, maxX: 1.75, minZ: -17.0, maxZ: 11.8, elevationY: 1.82 });
    this.collision.addWalkableRect({ id: 'sr_north_bank', minX: -40, maxX: 40, minZ: -24.0, maxZ: -16.4, elevationY: 1.2 });

    this.collision.addObstacleBox({ id: 'sr_culvert', minX: -20.6, maxX: -15.4, minZ: 9.6, maxZ: 12.2 });
    this.collision.addObstacleBox({ id: 'sr_travel_board', minX: -7.35, maxX: -5.65, minZ: 13.95, maxZ: 14.45 });
    this.collision.addObstacleCircle({ id: 'sr_npc_kenji', x: 5.2, z: 13.5, radius: 0.45 });
  }

  private registerFishingZones(): void {
    this.fishingZones.addZone({
      id: 'sr_upper_rapids',
      labelVi: 'Ghềnh Đá Thượng Nguồn',
      minX: -42, maxX: -12, minZ: 10.6, maxZ: 13.4,
      waterDirX: 0, waterDirZ: -1, minFacingDot: 0.3,
      baseDepthM: 2.2, maxCastRangeM: 34, baitfishRichness: 1.15,
    });
    this.fishingZones.addZone({
      id: 'sr_middle_sandbar',
      labelVi: 'Bãi Cát Trung Lưu',
      minX: 4.5, maxX: 18.5, minZ: 3.6, maxZ: 7.2,
      waterDirX: 0, waterDirZ: -1, minFacingDot: 0.2,
      baseDepthM: 3.4, maxCastRangeM: 45, baitfishRichness: 1.1,
    });
    this.fishingZones.addZone({
      id: 'sr_estuary_bank',
      labelVi: 'Bờ Đá Hạ Lưu (Nước Lợ)',
      minX: 20, maxX: 42, minZ: 10.6, maxZ: 13.4,
      waterDirX: 0, waterDirZ: -1, minFacingDot: 0.3,
      baseDepthM: 4.2, maxCastRangeM: 42, baitfishRichness: 1.2,
    });
    this.fishingZones.addZone({
      id: 'sr_middle_sandbar',
      labelVi: 'Cầu Sông Bạc (Trung Lưu)',
      minX: -1.75, maxX: 1.75, minZ: -15.0, maxZ: 9.0,
      waterDirX: 1, waterDirZ: 0, minFacingDot: -0.9,
      baseDepthM: 3.8, maxCastRangeM: 42, baitfishRichness: 1.15,
    });
  }

  public getNearestInteractable(x: number, z: number): InteractableSpot | null {
    let best: InteractableSpot | null = null;
    let bestDistSq = Number.POSITIVE_INFINITY;
    for (const spot of this.interactables) {
      const dx = spot.x - x;
      const dz = spot.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= spot.radius * spot.radius && d2 < bestDistSq) {
        bestDistSq = d2;
        best = spot;
      }
    }
    return best;
  }

  public setLanternIntensity(lanternFactor: number): void {
    const f = Math.max(0, Math.min(1, lanternFactor));
    for (const lamp of this.streetlights) lamp.setNightFactor(f);
    for (const light of this.lanternLights) light.intensity = f * 3.0;
  }

  public update(dt: number): void {
    this.elapsedTime += dt;

    for (const skiff of this.floatingSkiffs) {
      const wy = this.water.sampleWaveHeight(skiff.x, skiff.z);
      animateBoatBob(skiff.obj, this.elapsedTime, wy - 0.02, skiff.phase);
    }

    for (const streak of this.currentFoamStreaks) {
      streak.position.x += dt * 1.85;
      if (streak.position.x > 42) streak.position.x = -42;
      streak.position.y = this.water.sampleWaveHeight(streak.position.x, streak.position.z) + 0.04;
    }

    for (const school of this.baitfishSchools) school.update(this.elapsedTime);
    for (const npc of this.npcs) animateNpcIdle(npc.rig, this.elapsedTime, npc.phaseOffset);
  }
}
