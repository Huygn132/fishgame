import * as THREE from 'three';
import {
  BaitfishSchool,
  animateBoatBob,
  animateNpcIdle,
  buildBench,
  buildBollard,
  buildBreakwaterTetrapods,
  buildCoolerBox,
  buildFishMarketStall,
  buildFishingBoat,
  buildJapanesePine,
  buildLifeRingPost,
  buildLighthouse,
  buildNoticeSign,
  buildNpcRig,
  buildPierSection,
  buildRowingSkiff,
  buildStreetlight,
  buildTackleShop,
  buildVendingMachine,
  getConcreteTexture,
  getWoodPlankTexture,
  jitterVerticesWatertight,
  type CharacterRig,
  type LighthouseRig,
  type StreetlightRig,
} from '../assets';
import type { CollisionSystem } from './CollisionSystem';
import type { CoastalWater } from './CoastalWater';
import type { FishingZoneSystem } from './FishingZoneSystem';
import { ART_PALETTE } from './lightingAndStyle';

export interface InteractableSpot {
  id: string;
  type: 'shop' | 'market' | 'npc' | 'travel' | 'bench';
  labelVi: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

interface FloatingProp {
  object: THREE.Object3D;
  baseX: number;
  baseZ: number;
  baseYOffset: number;
  phase: number;
}

/**
 * Builds and animates Blue Harbor (Osaka-inspired stylized coastal fishing port)
 * using procedural 3D assets from src/assets/, solid collision bounds, and valid fishing zones.
 */
export class BlueHarborWorld {
  public readonly root = new THREE.Group();
  public readonly interactables: InteractableSpot[] = [];

  private readonly floatingProps: FloatingProp[] = [];
  private readonly streetlights: StreetlightRig[] = [];
  private readonly lanternLights: THREE.PointLight[] = [];
  private readonly baitfishSchools: BaitfishSchool[] = [];
  private readonly npcs: Array<{ rig: CharacterRig; phaseOffset: number }> = [];
  private lighthouseRig: LighthouseRig | null = null;
  private nightFactor = 0;
  private elapsedTime = 0;

  constructor(
    private readonly collision: CollisionSystem,
    private readonly fishingZones: FishingZoneSystem,
    private readonly water: CoastalWater,
  ) {
    this.root.name = 'Env_BlueHarbor';
    this.buildHarborGeometry(collision);
    this.registerFishingZones(fishingZones);
  }

  public activate(): void {
    this.collision.clear();
    this.fishingZones.clear();
    this.registerCollisions(this.collision);
    this.registerFishingZones(this.fishingZones);
  }

  private registerCollisions(collision: CollisionSystem): void {
    collision.setSafeSpawn(0, 1.5, 13.8);
    collision.addWalkableRect({ id: 'quay_promenade', minX: -35.5, maxX: 35.5, minZ: 12.0, maxZ: 28.5, elevationY: 1.5 });
    collision.addWalkableRect({ id: 'main_pier_steps', minX: -2.0, maxX: 2.0, minZ: 10.4, maxZ: 12.6, elevationY: 1.3 });
    collision.addWalkableRect({ id: 'main_pier_stem', minX: -1.95, maxX: 1.95, minZ: -16.4, maxZ: 11.4, elevationY: 1.12 });
    collision.addWalkableRect({ id: 'main_pier_head', minX: -7.5, maxX: 7.5, minZ: -20.4, maxZ: -15.6, elevationY: 1.12 });
    collision.addWalkableRect({ id: 'east_dock_steps', minX: 13.6, maxX: 17.4, minZ: 10.4, maxZ: 12.6, elevationY: 1.3 });
    collision.addWalkableRect({ id: 'east_dock', minX: 13.55, maxX: 17.45, minZ: -7.9, maxZ: 11.4, elevationY: 1.12 });
    collision.addWalkableRect({ id: 'west_breakwater', minX: -33.8, maxX: -27.3, minZ: -24.4, maxZ: 12.8, elevationY: 1.5 });
    collision.addWalkableRect({ id: 'lighthouse_plaza', minX: -35.8, maxX: -24.2, minZ: -34.2, maxZ: -23.4, elevationY: 1.5 });

    collision.addObstacleCircle({ id: 'lighthouse_tower', x: -30.0, z: -29.0, radius: 2.55 });
    for (const [i, [bx, bz]] of ([
      [-24, 12.6], [-16, 12.6], [-8, 12.6], [8, 12.6], [22, 12.6], [30, 12.6],
      [-27.8, 4], [-27.8, -6], [-27.8, -16],
    ] as const).entries()) {
      collision.addObstacleCircle({ id: `bollard_${i}`, x: bx, z: bz, radius: 0.28 });
    }
    collision.addObstacleBox({ id: 'shop_tackle', minX: -17.6, maxX: -10.4, minZ: 18.8, maxZ: 24.8 });
    collision.addObstacleCircle({ id: 'npc_shopkeeper', x: -15.8, z: 18.6, radius: 0.42 });
    collision.addObstacleBox({ id: 'fish_market', minX: 7.7, maxX: 16.3, minZ: 18.7, maxZ: 24.5 });
    collision.addObstacleCircle({ id: 'npc_elder', x: 4.8, z: 13.0, radius: 0.45 });
    collision.addObstacleBox({ id: 'travel_board', minX: -7.35, maxX: -5.65, minZ: 12.95, maxZ: 13.45 });
    collision.addObstacleBox({ id: 'vending_machine', minX: -9.2, maxX: -8.0, minZ: 21.6, maxZ: 22.4 });
    collision.addObstacleBox({ id: 'bench_-10_13.2', minX: -10.85, maxX: -9.15, minZ: 12.88, maxZ: 13.52 });
    collision.addObstacleBox({ id: 'bench_22_13.2', minX: 21.15, maxX: 22.85, minZ: 12.88, maxZ: 13.52 });
  }

  private buildHarborGeometry(collision: CollisionSystem): void {
    const concreteLightMat = new THREE.MeshStandardMaterial({
      color: ART_PALETTE.concreteLight,
      map: getConcreteTexture(false, 6, 2),
      roughness: 0.9,
      flatShading: true,
    });
    const concreteWetMat = new THREE.MeshStandardMaterial({
      color: ART_PALETTE.concreteWet,
      map: getConcreteTexture(true, 6, 1),
      roughness: 0.88,
      flatShading: true,
    });
    const woodPierMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: getWoodPlankTexture('pier', 2, 4),
      roughness: 0.84,
      flatShading: true,
    });
    const woodDarkMat = new THREE.MeshStandardMaterial({
      color: ART_PALETTE.woodDark,
      roughness: 0.88,
      flatShading: true,
    });

    // Safe Spawn Point facing down Main Pier toward sea (-Z)
    collision.setSafeSpawn(0, 1.5, 13.8);

    // -------------------------------------------------------------------------
    // 1. Stone Quay Promenade & Inland Backing
    // -------------------------------------------------------------------------
    const quayMesh = new THREE.Mesh(new THREE.BoxGeometry(74, 2.4, 18), concreteLightMat);
    quayMesh.name = 'Env_QuayPromenade';
    quayMesh.position.set(0, 0.3, 21);
    quayMesh.castShadow = true;
    quayMesh.receiveShadow = true;
    this.root.add(quayMesh);

    const quayTidalBase = new THREE.Mesh(new THREE.BoxGeometry(74.4, 0.85, 1.2), concreteWetMat);
    quayTidalBase.position.set(0, 0.1, 12.1);
    quayTidalBase.receiveShadow = true;
    this.root.add(quayTidalBase);

    collision.addWalkableRect({
      id: 'quay_promenade',
      minX: -35.5,
      maxX: 35.5,
      minZ: 12.0,
      maxZ: 28.5,
      elevationY: 1.5,
    });

    const hillSlope = new THREE.Mesh(
      new THREE.BoxGeometry(88, 6.0, 20),
      new THREE.MeshStandardMaterial({
        color: ART_PALETTE.foliageSun,
        roughness: 0.9,
        flatShading: true,
      }),
    );
    hillSlope.position.set(0, 3.6, 39);
    hillSlope.receiveShadow = true;
    this.root.add(hillSlope);

    // -------------------------------------------------------------------------
    // 2. Main Wooden Pier + T-Head + Steps (using buildPierSection)
    // -------------------------------------------------------------------------
    this.buildSteps(0, 12.0, 4.0, 1.5, 1.1, concreteLightMat);
    collision.addWalkableRect({
      id: 'main_pier_steps',
      minX: -2.0,
      maxX: 2.0,
      minZ: 10.4,
      maxZ: 12.6,
      elevationY: 1.3,
    });

    for (let z = 10; z >= -14; z -= 4) {
      const section = buildPierSection(4.0, 4.0, 'Env_MainPierSection');
      section.position.set(0, 0, z);
      this.root.add(section);
    }

    const tHeadBase = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.28, 4.6), woodDarkMat);
    tHeadBase.name = 'Env_MainPierTHeadBase';
    tHeadBase.position.set(0, 0.94, -18.2);
    tHeadBase.castShadow = true;
    tHeadBase.receiveShadow = true;
    this.root.add(tHeadBase);

    const tHeadDeck = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.08, 4.4), woodPierMat);
    tHeadDeck.position.set(0, 1.09, -18.2);
    tHeadDeck.castShadow = true;
    tHeadDeck.receiveShadow = true;
    this.root.add(tHeadDeck);

    // Corner pilings under T-head
    const pilingGeo = new THREE.CylinderGeometry(0.15, 0.17, 3.3, 8);
    const dummy = new THREE.Object3D();
    const headPilingCoords: Array<[number, number]> = [
      [-7.2, -20.2],
      [-3.6, -20.2],
      [3.6, -20.2],
      [7.2, -20.2],
      [-7.2, -16.1],
      [-3.6, -16.1],
      [3.6, -16.1],
      [7.2, -16.1],
    ];
    const headPilings = new THREE.InstancedMesh(pilingGeo, woodDarkMat, headPilingCoords.length);
    headPilings.castShadow = true;
    headPilingCoords.forEach(([px, pz], idx) => {
      dummy.position.set(px, -0.35, pz);
      dummy.updateMatrix();
      headPilings.setMatrixAt(idx, dummy.matrix);
    });
    this.root.add(headPilings);

    collision.addWalkableRect({
      id: 'main_pier_stem',
      minX: -1.95,
      maxX: 1.95,
      minZ: -16.4,
      maxZ: 11.4,
      elevationY: 1.12,
    });
    collision.addWalkableRect({
      id: 'main_pier_head',
      minX: -7.5,
      maxX: 7.5,
      minZ: -20.4,
      maxZ: -15.6,
      elevationY: 1.12,
    });

    // Pier props (life ring & cooler box)
    const lifeRing = buildLifeRingPost('Prop_LifeRing_Pier');
    lifeRing.position.set(-6.8, 1.12, -16.4);
    this.root.add(lifeRing);

    const pierCooler = buildCoolerBox(0x2fa8b8, 'Prop_Cooler_Pier');
    pierCooler.position.set(5.4, 1.12, -16.6);
    pierCooler.rotation.y = 0.4;
    this.root.add(pierCooler);

    // -------------------------------------------------------------------------
    // 3. East Wooden Dock (Boat Mooring Pier)
    // -------------------------------------------------------------------------
    this.buildSteps(15.5, 12.0, 3.8, 1.5, 1.1, concreteLightMat);
    collision.addWalkableRect({
      id: 'east_dock_steps',
      minX: 13.6,
      maxX: 17.4,
      minZ: 10.4,
      maxZ: 12.6,
      elevationY: 1.3,
    });

    for (let z = 10; z >= -6; z -= 4) {
      const section = buildPierSection(4.0, 4.0, 'Env_EastDockSection');
      section.position.set(15.5, 0, z);
      this.root.add(section);
    }

    collision.addWalkableRect({
      id: 'east_dock',
      minX: 13.55,
      maxX: 17.45,
      minZ: -7.9,
      maxZ: 11.4,
      elevationY: 1.12,
    });

    // -------------------------------------------------------------------------
    // 4. West Breakwater, Tetrapods & 18m Lighthouse
    // -------------------------------------------------------------------------
    const breakwaterArm = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.5, 36.5), concreteLightMat);
    breakwaterArm.name = 'Env_BreakwaterWest';
    breakwaterArm.position.set(-30.6, 0.25, -6.0);
    breakwaterArm.castShadow = true;
    breakwaterArm.receiveShadow = true;
    this.root.add(breakwaterArm);

    const lighthousePlaza = new THREE.Mesh(new THREE.BoxGeometry(12.0, 2.6, 11.0), concreteLightMat);
    lighthousePlaza.name = 'Env_LighthousePlaza';
    lighthousePlaza.position.set(-30.0, 0.2, -29.0);
    lighthousePlaza.castShadow = true;
    lighthousePlaza.receiveShadow = true;
    this.root.add(lighthousePlaza);

    collision.addWalkableRect({
      id: 'west_breakwater',
      minX: -33.8,
      maxX: -27.3,
      minZ: -24.4,
      maxZ: 12.8,
      elevationY: 1.5,
    });
    collision.addWalkableRect({
      id: 'lighthouse_plaza',
      minX: -35.8,
      maxX: -24.2,
      minZ: -34.2,
      maxZ: -23.4,
      elevationY: 1.5,
    });

    const tetrapodTransforms: Array<{ position: THREE.Vector3; scale: number }> = [];
    for (let i = 0; i < 16; i++) {
      tetrapodTransforms.push({
        position: new THREE.Vector3(-35.4 - (i % 2) * 0.75, 0.15, 10 - i * 2.8),
        scale: 1.05 + (i % 3) * 0.1,
      });
    }
    this.root.add(buildBreakwaterTetrapods(tetrapodTransforms));

    this.lighthouseRig = buildLighthouse('Prop_Lighthouse_01');
    this.lighthouseRig.root.position.set(-30.0, 1.5, -29.0);
    this.root.add(this.lighthouseRig.root);
    collision.addObstacleCircle({ id: 'lighthouse_tower', x: -30.0, z: -29.0, radius: 2.55 });

    // Mooring bollards along quay & breakwater
    const bollardCoords: Array<[number, number]> = [
      [-24, 12.6],
      [-16, 12.6],
      [-8, 12.6],
      [8, 12.6],
      [22, 12.6],
      [30, 12.6],
      [-27.8, 4],
      [-27.8, -6],
      [-27.8, -16],
    ];
    bollardCoords.forEach(([bx, bz], i) => {
      const bollard = buildBollard(`Prop_Bollard_${i}`);
      bollard.position.set(bx, 1.5, bz);
      this.root.add(bollard);
      collision.addObstacleCircle({ id: `bollard_${i}`, x: bx, z: bz, radius: 0.28 });
    });

    // -------------------------------------------------------------------------
    // 5. Buildings (with Vietnamese Signage), NPCs & Street Furniture
    // -------------------------------------------------------------------------
    const tackleShop = buildTackleShop('Building_TackleShop');
    tackleShop.position.set(-14, 1.5, 22);
    tackleShop.rotation.y = Math.PI; // Face -Z toward harbor
    this.root.add(tackleShop);
    collision.addObstacleBox({
      id: 'shop_tackle',
      minX: -17.6,
      maxX: -10.4,
      minZ: 18.8,
      maxZ: 24.8,
    });
    this.interactables.push({
      id: 'shop_tackle',
      type: 'shop',
      labelVi: 'Cửa hàng Dụng cụ Câu cá',
      x: -14,
      y: 1.5,
      z: 17.9,
      radius: 2.8,
    });

    const shopkeeper = buildNpcRig('tackle_shopkeeper');
    shopkeeper.root.position.set(-15.8, 1.5, 18.6);
    shopkeeper.root.rotation.y = Math.PI;
    this.root.add(shopkeeper.root);
    this.npcs.push({ rig: shopkeeper, phaseOffset: 0.4 });
    collision.addObstacleCircle({ id: 'npc_shopkeeper', x: -15.8, z: 18.6, radius: 0.42 });

    const fishMarket = buildFishMarketStall('Building_FishMarket');
    fishMarket.position.set(12, 1.5, 22);
    fishMarket.rotation.y = Math.PI; // Face -Z toward harbor
    this.root.add(fishMarket);
    collision.addObstacleBox({
      id: 'fish_market',
      minX: 7.7,
      maxX: 16.3,
      minZ: 18.7,
      maxZ: 24.5,
    });
    this.interactables.push({
      id: 'npc_market',
      type: 'market',
      labelVi: 'Chợ Cá Cảng Xanh (Bán cá & Đơn hàng)',
      x: 12,
      y: 1.5,
      z: 17.8,
      radius: 3.0,
    });

    const chef = buildNpcRig('fish_market_chef');
    chef.root.position.set(12.2, 1.5, 19.6);
    chef.root.rotation.y = Math.PI;
    this.root.add(chef.root);
    this.npcs.push({ rig: chef, phaseOffset: 1.7 });

    const harborElder = buildNpcRig('harbor_elder');
    harborElder.root.position.set(4.8, 1.5, 13.0);
    harborElder.root.rotation.y = Math.PI * 0.85;
    this.root.add(harborElder.root);
    this.npcs.push({ rig: harborElder, phaseOffset: 2.8 });
    collision.addObstacleCircle({ id: 'npc_elder', x: 4.8, z: 13.0, radius: 0.45 });
    this.interactables.push({
      id: 'npc_elder',
      type: 'npc',
      labelVi: 'Ông Lão Bến Cảng (Nhiệm vụ & Hướng dẫn)',
      x: 4.8,
      y: 1.5,
      z: 13.0,
      radius: 2.6,
    });

    const travelBoard = buildNoticeSign(
      'harbor-map',
      'BẢN ĐỒ KHU VỰC',
      'Cảng Xanh • Sông Bạc • Đảo Ngọc',
      'Prop_TravelBoard',
    );
    travelBoard.position.set(-6.5, 1.5, 13.2);
    this.root.add(travelBoard);
    collision.addObstacleBox({
      id: 'travel_board',
      minX: -7.35,
      maxX: -5.65,
      minZ: 12.95,
      maxZ: 13.45,
    });
    this.interactables.push({
      id: 'travel_board',
      type: 'travel',
      labelVi: 'Bản đồ Khu vực (Chuyển bến câu)',
      x: -6.5,
      y: 1.5,
      z: 13.2,
      radius: 2.5,
    });

    const vending = buildVendingMachine('Prop_VendingMachine');
    vending.position.set(-8.6, 1.5, 22.0);
    vending.rotation.y = Math.PI;
    this.root.add(vending);
    collision.addObstacleBox({
      id: 'vending_machine',
      minX: -9.2,
      maxX: -8.0,
      minZ: 21.6,
      maxZ: 22.4,
    });

    // Benches
    for (const [bx, bz] of [
      [-10, 13.2],
      [22, 13.2],
    ] as const) {
      const bench = buildBench(`Prop_Bench_${bx}`);
      bench.position.set(bx, 1.5, bz);
      this.root.add(bench);
      collision.addObstacleBox({
        id: `bench_${bx}_${bz}`,
        minX: bx - 0.85,
        maxX: bx + 0.85,
        minZ: bz - 0.32,
        maxZ: bz + 0.32,
      });
    }

    // Coastal Streetlamps
    const lampCoords: Array<[number, number, number]> = [
      [-22, 1.5, 13.2],
      [-4, 1.5, 13.2],
      [10, 1.5, 13.2],
      [28, 1.5, 13.2],
      [-28.2, 1.5, -20],
      [0, 1.12, -16.8],
    ];
    lampCoords.forEach(([lx, ly, lz], idx) => {
      const lamp = buildStreetlight(`Prop_Streetlight_${idx}`);
      lamp.root.position.set(lx, ly, lz);
      lamp.root.rotation.y = Math.PI;
      this.root.add(lamp.root);
      this.streetlights.push(lamp);

      if (idx < 4) {
        const point = new THREE.PointLight(0xffbe5c, 0, 14, 2);
        point.position.set(lx, ly + 3.3, lz - 0.5);
        this.root.add(point);
        this.lanternLights.push(point);
      }

      collision.addObstacleCircle({ id: `lamp_${idx}`, x: lx, z: lz, radius: 0.22 });
    });

    // -------------------------------------------------------------------------
    // 6. Moored Fishing Boats, Buoys, Baitfish Schools, Japanese Pines & Skyline
    // -------------------------------------------------------------------------
    const boat1 = buildFishingBoat({ hullColor: 0xf3ebd8, trimColor: 0x1d5f82, name: 'Prop_Boat_01' });
    boat1.position.set(20.8, 0, -2.5);
    boat1.rotation.y = 0.08;
    this.root.add(boat1);
    this.floatingProps.push({ object: boat1, baseX: 20.8, baseZ: -2.5, baseYOffset: -0.05, phase: 0.3 });

    const boat2 = buildFishingBoat({ hullColor: 0xe6f0f5, trimColor: 0xd94e3b, name: 'Prop_Boat_02' });
    boat2.position.set(21.4, 0, 6.2);
    boat2.rotation.y = -0.06;
    this.root.add(boat2);
    this.floatingProps.push({ object: boat2, baseX: 21.4, baseZ: 6.2, baseYOffset: -0.05, phase: 1.9 });

    const skiff = buildRowingSkiff('Prop_RowingSkiff_01');
    skiff.position.set(11.4, 0, 4.5);
    skiff.rotation.y = 0.15;
    this.root.add(skiff);
    this.floatingProps.push({ object: skiff, baseX: 11.4, baseZ: 4.5, baseYOffset: -0.02, phase: 3.1 });

    this.buildChannelBuoy(-12, -16);
    this.buildChannelBuoy(11, -24);

    for (const [sx, sz] of [
      [-6.5, -24.5],
      [7.0, -21.5],
      [-21.0, -12.0],
    ] as const) {
      const school = new BaitfishSchool({
        count: 48,
        radius: 2.3,
        depthY: -0.24,
        center: new THREE.Vector3(sx, 0, sz),
      });
      this.root.add(school.mesh);
      this.baitfishSchools.push(school);
    }

    // Coastal Japanese Black Pines on hillside
    const pineConfigs: Array<[number, number, number, number]> = [
      [-32, 32, 1.15, 11],
      [-22, 33, 0.98, 23],
      [-8, 34, 1.22, 37],
      [6, 33, 1.08, 43],
      [22, 32, 1.15, 59],
      [33, 34, 0.95, 71],
    ];
    for (const [px, pz, scale, seed] of pineConfigs) {
      const pine = buildJapanesePine(seed, scale, `Prop_Pine_${seed}`);
      pine.position.set(px, 6.2, pz);
      this.root.add(pine);
    }

    this.buildDistantHorizon();
  }

  private buildSteps(
    cx: number,
    zTop: number,
    width: number,
    yTop: number,
    yBottom: number,
    mat: THREE.Material,
  ): void {
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const t = (i + 1) / steps;
      const y = THREE.MathUtils.lerp(yTop, yBottom, t);
      const step = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, 0.42), mat);
      step.position.set(cx, y - 0.1, zTop - i * 0.36);
      step.castShadow = true;
      step.receiveShadow = true;
      this.root.add(step);
    }
  }

  private buildChannelBuoy(x: number, z: number): void {
    const buoy = new THREE.Group();
    buoy.name = 'Prop_HarborBuoy';
    buoy.position.set(x, 0, z);

    const vermilionMat = new THREE.MeshStandardMaterial({
      color: ART_PALETTE.accentVermilion,
      roughness: 0.55,
      flatShading: true,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.05, 8), vermilionMat);
    base.position.y = 0.32;
    base.castShadow = true;
    buoy.add(base);

    const topMat = new THREE.MeshStandardMaterial({
      color: ART_PALETTE.accentAmber,
      emissive: ART_PALETTE.accentAmber,
      emissiveIntensity: 0.55,
    });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), topMat);
    beacon.position.y = 1.02;
    buoy.add(beacon);

    this.root.add(buoy);
    this.floatingProps.push({ object: buoy, baseX: x, baseZ: z, baseYOffset: 0, phase: x * 0.5 });
  }

  private buildDistantHorizon(): void {
    const ridgeMatFar = new THREE.MeshStandardMaterial({
      color: 0x5c8284,
      roughness: 0.96,
      flatShading: true,
    });
    const ridgeMatNear = new THREE.MeshStandardMaterial({
      color: 0x426b62,
      roughness: 0.94,
      flatShading: true,
    });
    const townWallMat = new THREE.MeshStandardMaterial({
      color: 0x93a8b8,
      roughness: 0.88,
      flatShading: true,
    });
    const townRoofMat = new THREE.MeshStandardMaterial({
      color: 0x546b82,
      roughness: 0.8,
      flatShading: true,
    });

    // Multi-ridge jittered low-poly coastal mountains grounded firmly below horizon
    const mountainSpecs: Array<[number, number, number, number, number, boolean]> = [
      [-135, -170, 56, 36, 101, true],
      [-78, -195, 72, 48, 203, true],
      [-18, -185, 64, 40, 307, false],
      [48, -195, 78, 52, 409, true],
      [112, -175, 58, 34, 503, false],
      [-105, -148, 38, 22, 601, false],
      [82, -150, 42, 24, 709, false],
    ];
    for (const [mx, mz, r, h, seed, isFar] of mountainSpecs) {
      const geo = new THREE.ConeGeometry(r, h, 8, 3);
      jitterVerticesWatertight(geo, r * 0.14, h * 0.08, r * 0.14, seed);
      const m = new THREE.Mesh(geo, isFar ? ridgeMatFar : ridgeMatNear);
      m.position.set(mx, h * 0.38 - 2.0, mz);
      m.rotation.y = seed * 0.37;
      this.root.add(m);
    }

    // Grounded Osaka-inspired distant port town (seawall base, stepped warehouses, gabled roofs, harbor cranes)
    const townBase = new THREE.Mesh(new THREE.BoxGeometry(110, 4.0, 22), townWallMat);
    townBase.position.set(95, 0.2, -138);
    this.root.add(townBase);

    const bldGeo = new THREE.BoxGeometry(1, 1, 1);
    const roofGeo = new THREE.ConeGeometry(0.75, 0.45, 4);
    roofGeo.rotateY(Math.PI / 4);
    const bldCount = 16;
    const buildings = new THREE.InstancedMesh(bldGeo, townWallMat, bldCount);
    const roofs = new THREE.InstancedMesh(roofGeo, townRoofMat, bldCount);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < bldCount; i++) {
      const w = 6.5 + (i % 3) * 2.2;
      const d = 5.5 + (i % 2) * 2.0;
      const h = 6.5 + ((i * 5) % 11);
      const bx = 48 + i * 6.4;
      const bz = -134 - (i % 3) * 5.2;

      dummy.position.set(bx, h * 0.5 + 0.8, bz);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      buildings.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, h + 1.4, bz);
      dummy.scale.set(w * 1.05, 3.2, d * 1.05);
      dummy.updateMatrix();
      roofs.setMatrixAt(i, dummy.matrix);
    }
    this.root.add(buildings, roofs);
  }

  private registerFishingZones(fishingZones: FishingZoneSystem): void {
    fishingZones.addZone({
      id: 'zone_pier_north',
      labelVi: 'Đầu Cầu Tàu Chính (Hướng Bắc)',
      minX: -7.5,
      maxX: 7.5,
      minZ: -20.5,
      maxZ: -18.2,
      waterDirX: 0,
      waterDirZ: -1,
      minFacingDot: 0.35,
      baseDepthM: 5.2,
      maxCastRangeM: 55,
      baitfishRichness: 1.25,
    });

    fishingZones.addZone({
      id: 'zone_pier_west',
      labelVi: 'Mạn Tây Cầu Tàu',
      minX: -2.0,
      maxX: -0.4,
      minZ: -18.5,
      maxZ: 8.0,
      waterDirX: -1,
      waterDirZ: 0,
      minFacingDot: 0.35,
      baseDepthM: 3.8,
      maxCastRangeM: 22,
      baitfishRichness: 1.0,
    });

    fishingZones.addZone({
      id: 'zone_pier_east',
      labelVi: 'Mạn Đông Cầu Tàu',
      minX: 0.4,
      maxX: 2.0,
      minZ: -18.5,
      maxZ: 8.0,
      waterDirX: 1,
      waterDirZ: 0,
      minFacingDot: 0.35,
      baseDepthM: 3.5,
      maxCastRangeM: 32,
      baitfishRichness: 1.1,
    });

    fishingZones.addZone({
      id: 'zone_breakwater_lighthouse',
      labelVi: 'Đê Chắn Sóng & Hải Đăng',
      minX: -35.8,
      maxX: -24.2,
      minZ: -34.2,
      maxZ: -22.0,
      waterDirX: 0,
      waterDirZ: -1,
      minFacingDot: 0.2,
      baseDepthM: 7.8,
      maxCastRangeM: 60,
      baitfishRichness: 1.35,
    });

    fishingZones.addZone({
      id: 'zone_breakwater_inner',
      labelVi: 'Bờ Đê Chắn Sóng (Hướng Vịnh)',
      minX: -29.8,
      maxX: -27.2,
      minZ: -22.0,
      maxZ: 10.0,
      waterDirX: 1,
      waterDirZ: 0,
      minFacingDot: 0.35,
      baseDepthM: 4.1,
      maxCastRangeM: 24,
      baitfishRichness: 1.05,
    });

    // Quay seawall edges (excluding main pier stem [-2.5..2.5] so player never casts onto planks)
    fishingZones.addZone({
      id: 'zone_quay_west',
      labelVi: 'Bờ Kè Tây Cảng Xanh',
      minX: -26.5,
      maxX: -2.5,
      minZ: 12.0,
      maxZ: 14.5,
      waterDirX: 0,
      waterDirZ: -1,
      minFacingDot: 0.4,
      baseDepthM: 2.4,
      maxCastRangeM: 45,
      baitfishRichness: 0.9,
    });
    fishingZones.addZone({
      id: 'zone_quay_east',
      labelVi: 'Bờ Kè Đông Cảng Xanh',
      minX: 2.5,
      maxX: 12.0,
      minZ: 12.0,
      maxZ: 14.5,
      waterDirX: 0,
      waterDirZ: -1,
      minFacingDot: 0.4,
      baseDepthM: 2.4,
      maxCastRangeM: 45,
      baitfishRichness: 0.9,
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
    this.nightFactor = Math.max(0, Math.min(1, lanternFactor));
    for (const lamp of this.streetlights) {
      lamp.setNightFactor(this.nightFactor);
    }
    for (const light of this.lanternLights) {
      light.intensity = this.nightFactor * 3.2;
    }
  }

  public update(dt: number): void {
    this.elapsedTime += dt;

    this.lighthouseRig?.update(dt, this.nightFactor);

    for (const prop of this.floatingProps) {
      const waveY = this.water.sampleWaveHeight(prop.baseX, prop.baseZ);
      animateBoatBob(prop.object, this.elapsedTime, waveY + prop.baseYOffset, prop.phase);
    }

    for (const school of this.baitfishSchools) {
      school.update(this.elapsedTime);
    }

    for (const npc of this.npcs) {
      animateNpcIdle(npc.rig, this.elapsedTime, npc.phaseOffset);
    }
  }
}
