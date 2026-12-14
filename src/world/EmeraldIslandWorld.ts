import * as THREE from 'three';
import {
  BaitfishSchool,
  animateBoatBob,
  animateNpcIdle,
  buildBench,
  buildBroadleafTree,
  buildCoastalCliffCluster,
  buildCoastalRock,
  buildCoastalRocksInstanced,
  buildCoolerBox,
  buildFishingBoat,
  buildIslandDock,
  buildJapanesePine,
  buildLifeRingPost,
  buildNoticeSign,
  buildNpcRig,
  buildSeaCaveArch,
  buildStoneLantern,
  buildStreetlight,
  buildToriiGate,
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
 * Map 03: Emerald Island (offshore coral & deep-current island).
 * Uses procedural IslandProps (buildSeaCaveArch, buildCoastalCliffCluster, buildIslandDock,
 * buildToriiGate, buildStoneLantern) + sandy beach, forest, rocky cape, and deep ocean zones.
 */
export class EmeraldIslandWorld {
  public readonly root = new THREE.Group();
  public readonly interactables: InteractableSpot[] = [];

  private readonly streetlights: StreetlightRig[] = [];
  private readonly lanternLights: THREE.PointLight[] = [];
  private readonly baitfishSchools: BaitfishSchool[] = [];
  private readonly npcs: Array<{ rig: CharacterRig; phaseOffset: number }> = [];
  private readonly floatingBoats: Array<{ obj: THREE.Object3D; x: number; z: number; phase: number }> = [];
  private elapsedTime = 0;

  constructor(
    private readonly collision: CollisionSystem,
    private readonly fishingZones: FishingZoneSystem,
    private readonly water: CoastalWater,
  ) {
    this.root.name = 'Env_EmeraldIsland';
    this.buildWorld();
  }

  public activate(): void {
    this.collision.clear();
    this.fishingZones.clear();
    this.registerCollisions();
    this.registerFishingZones();
  }

  private buildWorld(): void {
    const sandMat = new THREE.MeshStandardMaterial({
      color: ART_PALETTE.sandWarm,
      roughness: 0.92,
      flatShading: true,
    });
    const grassMat = new THREE.MeshStandardMaterial({
      color: ART_PALETTE.foliageSun,
      roughness: 0.9,
      flatShading: true,
    });
    const cliffMat = new THREE.MeshStandardMaterial({
      color: ART_PALETTE.rockSlate,
      map: getConcreteTexture(true, 4, 3),
      roughness: 0.92,
      flatShading: true,
    });

    // Crescent Sand Beach & Island Interior Forest Plateau
    const beachBase = new THREE.Mesh(new THREE.BoxGeometry(54, 1.8, 16), sandMat);
    beachBase.position.set(0, 0.0, 12);
    beachBase.receiveShadow = true;
    this.root.add(beachBase);

    const interiorPlateau = new THREE.Mesh(new THREE.BoxGeometry(66, 3.4, 28), grassMat);
    interiorPlateau.position.set(0, 0.3, 30);
    interiorPlateau.castShadow = true;
    interiorPlateau.receiveShadow = true;
    this.root.add(interiorPlateau);

    const ramp = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 5), sandMat);
    ramp.position.set(0, 0.9, 17.8);
    ramp.rotation.x = -0.18;
    ramp.receiveShadow = true;
    this.root.add(ramp);

    // Small Wooden Boat Dock using IslandProps.buildIslandDock
    const islandDock = buildIslandDock(12.5, 3.6, 'Prop_IslandDock');
    islandDock.position.set(-14, 1.08, 2.0);
    this.root.add(islandDock);

    const lifeRing = buildLifeRingPost('Prop_IslandLifeRing');
    lifeRing.position.set(-12.5, 1.08, -3.4);
    this.root.add(lifeRing);

    const cooler = buildCoolerBox(0x2fa8b8, 'Prop_IslandCooler');
    cooler.position.set(-15.1, 1.08, 3.2);
    this.root.add(cooler);

    const islandBoat = buildFishingBoat({
      hullColor: 0xf7f1e3,
      trimColor: 0x2e9e9b,
      name: 'Prop_IslandBoat',
    });
    islandBoat.position.set(-19.5, 0, -1.5);
    islandBoat.rotation.y = 0.2;
    this.root.add(islandBoat);
    this.floatingBoats.push({ obj: islandBoat, x: -19.5, z: -1.5, phase: 0.7 });

    // East Rocky Deep-Water Cape & Abyssal Point
    const capeBase = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 28), cliffMat);
    capeBase.position.set(22, 0.1, 1.0);
    capeBase.castShadow = true;
    capeBase.receiveShadow = true;
    this.root.add(capeBase);

    const abyssTip = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 8.2, 4.4, 7), cliffMat);
    abyssTip.position.set(22, 0.0, -14.5);
    abyssTip.castShadow = true;
    abyssTip.receiveShadow = true;
    this.root.add(abyssTip);

    const capeRamp = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.8, 6.0), cliffMat);
    capeRamp.position.set(14.5, 0.9, 13.0);
    capeRamp.rotation.z = 0.18;
    capeRamp.receiveShadow = true;
    this.root.add(capeRamp);

    // Coastal Sea Cave Arch + Cliff Clusters + Coastal Torii & Stone Lanterns
    const seaCave = buildSeaCaveArch(12, 8.2, 'Prop_SeaCaveArch');
    seaCave.position.set(-28, 0.0, 14);
    seaCave.rotation.y = 0.35;
    this.root.add(seaCave);

    const cliffWest = buildCoastalCliffCluster(401, 1.35, 'Prop_IslandCliff_West');
    cliffWest.position.set(-33, 0.0, 26);
    this.root.add(cliffWest);

    const cliffEast = buildCoastalCliffCluster(409, 1.2, 'Prop_IslandCliff_East');
    cliffEast.position.set(32, 0.0, 22);
    this.root.add(cliffEast);

    const torii = buildToriiGate(1.05, 'Prop_IslandTorii');
    torii.position.set(22, 2.2, -11.5);
    this.root.add(torii);

    for (const [lx, ly, lz] of [
      [19.5, 2.2, -10.5],
      [24.5, 2.2, -10.5],
      [-5.5, 0.9, 13.5],
    ] as const) {
      const lantern = buildStoneLantern(`Prop_IslandStoneLantern_${lx}`);
      lantern.position.set(lx, ly, lz);
      this.root.add(lantern);
    }

    // Offshore rocks & coral shelf boulders
    const rockTransforms: Array<{ position: THREE.Vector3; scale: THREE.Vector3; rotY: number }> = [
      { position: new THREE.Vector3(-8, -0.1, -6), scale: new THREE.Vector3(1.2, 0.9, 1.2), rotY: 0.4 },
      { position: new THREE.Vector3(-4, -0.2, -11), scale: new THREE.Vector3(0.9, 0.8, 0.9), rotY: 1.2 },
      { position: new THREE.Vector3(8, -0.1, -4), scale: new THREE.Vector3(1.35, 1.0, 1.35), rotY: 2.1 },
      { position: new THREE.Vector3(31, 0.2, -10), scale: new THREE.Vector3(1.8, 1.5, 1.8), rotY: 0.7 },
      { position: new THREE.Vector3(30, 0.0, -19), scale: new THREE.Vector3(2.1, 1.8, 2.1), rotY: 1.9 },
      { position: new THREE.Vector3(-25, 0.3, 6), scale: new THREE.Vector3(1.7, 1.4, 1.7), rotY: 2.8 },
    ];
    this.root.add(buildCoastalRocksInstanced(rockTransforms));

    const capRock = buildCoastalRock(1.4, 1, 'Prop_CapeRock');
    capRock.position.set(26.5, 2.2, -11.0);
    this.root.add(capRock);

    // Island Forest
    for (const [px, pz, sc, seed] of [
      [-22, 24, 1.2, 201], [-10, 26, 1.3, 205], [4, 25, 1.15, 209],
      [18, 26, 1.25, 211], [-28, 18, 1.05, 217], [25, 10, 0.95, 223],
    ] as const) {
      const pine = buildJapanesePine(seed, sc, `Prop_IslandPine_${seed}`);
      pine.position.set(px, pz > 17 ? 1.9 : 2.1, pz);
      this.root.add(pine);
    }

    for (const [bx, bz, sc, seed] of [
      [-16, 32, 1.25, 231], [-2, 31, 1.35, 233], [12, 33, 1.2, 239], [24, 28, 1.15, 241],
    ] as const) {
      const tree = buildBroadleafTree(seed, sc, `Prop_IslandBroadleaf_${seed}`);
      tree.position.set(bx, 1.9, bz);
      this.root.add(tree);
    }

    // Distant volcanic sea stacks using sculpted coastal cliff clusters + moss caps
    for (const [sx, sz, scale, rotY, seed] of [
      [-85, -120, 4.2, 0.4, 501],
      [95, -135, 4.8, 1.3, 509],
      [-12, -165, 5.6, 2.2, 521],
    ] as const) {
      const stack = buildCoastalCliffCluster(seed, scale, `Prop_DistantSeaStack_${seed}`);
      stack.position.set(sx, -1.5, sz);
      stack.rotation.y = rotY;
      this.root.add(stack);
    }

    // Baitfish schools
    for (const [sx, sz] of [[-6, -10], [12, -14], [20, -25]] as const) {
      const school = new BaitfishSchool({
        count: 54,
        radius: 2.6,
        depthY: -0.25,
        center: new THREE.Vector3(sx, 0, sz),
      });
      this.root.add(school.mesh);
      this.baitfishSchools.push(school);
    }

    // NPC, Travel Board, Bench & Streetlights
    const kenji = buildNpcRig('tourist_angler');
    kenji.root.position.set(-7.5, 0.9, 12.0);
    kenji.root.rotation.y = Math.PI * 0.9;
    this.root.add(kenji.root);
    this.npcs.push({ rig: kenji, phaseOffset: 1.1 });
    this.interactables.push({
      id: 'npc_kenji',
      type: 'npc',
      labelVi: 'Ngư Phủ Kenji (Hải lưu Đảo Ngọc)',
      x: -7.5,
      y: 0.9,
      z: 12.0,
      radius: 2.6,
    });

    const travelBoard = buildNoticeSign(
      'emerald-island-map',
      'BẢN ĐỒ ĐẢO NGỌC',
      'Rạn San Hô • Mũi Đá • Vực Thẳm',
      'Prop_IslandTravelBoard',
    );
    travelBoard.position.set(-10.5, 0.9, 9.8);
    this.root.add(travelBoard);
    this.interactables.push({
      id: 'travel_board',
      type: 'travel',
      labelVi: 'Bản đồ Khu vực (Chuyển bến câu)',
      x: -10.5,
      y: 0.9,
      z: 9.8,
      radius: 2.5,
    });

    const bench = buildBench('Prop_IslandBench');
    bench.position.set(0, 0.9, 13.5);
    this.root.add(bench);

    for (const [idx, lx, ly, lz] of [
      [0, -12.4, 1.08, 6.5],
      [1, 17.0, 2.2, -5.0],
      [2, -4.0, 0.9, 13.0],
    ] as const) {
      const lamp = buildStreetlight(`Prop_IslandLamp_${idx}`);
      lamp.root.position.set(lx, ly, lz);
      lamp.root.rotation.y = Math.PI;
      this.root.add(lamp.root);
      this.streetlights.push(lamp);

      const point = new THREE.PointLight(0xffbe5c, 0, 14, 2);
      point.position.set(lx, ly + 3.3, lz - 0.5);
      this.root.add(point);
      this.lanternLights.push(point);
    }
  }

  private registerCollisions(): void {
    this.collision.setSafeSpawn(-14, 1.08, 6.2);

    this.collision.addWalkableRect({ id: 'ei_dock', minX: -15.7, maxX: -12.3, minZ: -4.0, maxZ: 8.5, elevationY: 1.08 });
    this.collision.addWalkableRect({ id: 'ei_beach', minX: -22.5, maxX: 17.5, minZ: 5.5, maxZ: 19.2, elevationY: 0.9 });
    this.collision.addWalkableRect({ id: 'ei_cape_ramp', minX: 12.5, maxX: 17.5, minZ: 10.0, maxZ: 16.0, elevationY: 1.55 });
    this.collision.addWalkableRect({ id: 'ei_deep_cape_walk', minX: 14.5, maxX: 28.5, minZ: -12.5, maxZ: 14.5, elevationY: 2.2 });
    this.collision.addWalkableRect({ id: 'ei_abyss_tip_walk', minX: 17.0, maxX: 26.5, minZ: -20.2, maxZ: -11.5, elevationY: 2.2 });

    this.collision.addObstacleBox({ id: 'ei_travel_board', minX: -11.35, maxX: -9.65, minZ: 9.55, maxZ: 10.05 });
    this.collision.addObstacleCircle({ id: 'ei_npc_kenji', x: -7.5, z: 12.0, radius: 0.45 });
    this.collision.addObstacleCircle({ id: 'ei_cape_rock', x: 26.5, z: -11.0, radius: 1.5 });
    this.collision.addObstacleCircle({ id: 'ei_torii_l', x: 20.75, z: -11.5, radius: 0.3 });
    this.collision.addObstacleCircle({ id: 'ei_torii_r', x: 23.25, z: -11.5, radius: 0.3 });
  }

  private registerFishingZones(): void {
    this.fishingZones.addZone({
      id: 'ei_coral_shelf',
      labelVi: 'Rạn San Hô Nông',
      minX: -22.0, maxX: 10.0, minZ: -4.0, maxZ: 8.5,
      waterDirX: 0, waterDirZ: -1, minFacingDot: 0.3,
      baseDepthM: 8.5, maxCastRangeM: 58, baitfishRichness: 1.25,
    });
    this.fishingZones.addZone({
      id: 'ei_deep_cape',
      labelVi: 'Mũi Đá Biển Sâu',
      minX: 14.5, maxX: 28.5, minZ: -11.5, maxZ: 10.0,
      waterDirX: 1, waterDirZ: 0, minFacingDot: 0.25,
      baseDepthM: 24.0, maxCastRangeM: 75, baitfishRichness: 1.3,
    });
    this.fishingZones.addZone({
      id: 'ei_abyss_current',
      labelVi: 'Vực Thẳm Hải Lưu',
      minX: 17.0, maxX: 26.5, minZ: -20.2, maxZ: -14.0,
      waterDirX: 0, waterDirZ: -1, minFacingDot: 0.3,
      baseDepthM: 42.0, maxCastRangeM: 88, baitfishRichness: 1.4,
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

    for (const boat of this.floatingBoats) {
      const wy = this.water.sampleWaveHeight(boat.x, boat.z);
      animateBoatBob(boat.obj, this.elapsedTime, wy - 0.04, boat.phase);
    }

    for (const school of this.baitfishSchools) school.update(this.elapsedTime);
    for (const npc of this.npcs) animateNpcIdle(npc.rig, this.elapsedTime, npc.phaseOffset);
  }
}
