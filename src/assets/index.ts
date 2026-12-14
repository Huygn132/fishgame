// Core GPU memory & procedural geometry utilities
export {
  AssetCache,
  sharedAssetCache,
  disposeObject3D,
  countTriangles,
  markAsCachedResource,
  isCachedResource,
  type AssetCacheStats,
} from './core/AssetCache';

export {
  createLoftedGeometry,
  createTaperedLimbGeometry,
  createExtrudedPolygonGeometry,
  jitterVerticesWatertight,
  applyVerticalVertexGradient,
  enableShadows,
  mulberry32,
  type LoftSection,
  type LoftVertexColorFn,
} from './core/GeometryUtils';

// Procedural Canvas2D textures
export {
  getWoodPlankTexture,
  getConcreteTexture,
  getRoofTileTexture,
  getSignboardTexture,
  getNorenCurtainTexture,
  type WoodVariant,
} from './textures/CanvasTextures';

// Characters & animations
export {
  buildCharacterRig,
  toPlayerAnimationJoints,
  DEFAULT_ANGLER_COLORS,
  type CharacterRig,
  type CharacterColors,
  type CharacterHatType,
  type CharacterBuildOptions,
} from './characters/AnglerBuilder';

export {
  AnglerAnimator,
  type AnglerAnimState,
  type AnglerAnimParams,
} from './characters/AnglerAnimator';

export {
  buildNpcRig,
  animateNpcIdle,
  type NpcArchetype,
} from './characters/NpcBuilder';

// Fish species, builder, animator & baitfish schools
export {
  FISH_VISUAL_PROFILES,
  resolveFishVisualProfile,
  getAllFishVisualSpeciesIds,
  type FishTailShape,
  type FishPatternType,
  type FishVisualProfile,
} from './fish/FishSpeciesCatalog';

export {
  buildFishMesh,
  type FishBuildOptions,
  type FishRig,
} from './fish/FishBuilder';

export {
  FishAnimator,
  type FishAnimMode,
} from './fish/FishAnimator';

export {
  BaitfishSchool,
  type BaitfishSchoolOptions,
} from './fish/BaitfishSchool';

// Fishing gear (rods, reels, 15 lures, dynamic line + float)
export {
  buildRodRig,
  type RodPowerClass,
  type RodBuildOptions,
  type RodRig,
} from './gear/RodBuilder';

export {
  buildReelRig,
  type ReelBuildOptions,
  type ReelRig,
} from './gear/ReelBuilder';

export {
  buildLureMesh,
  resolveLureSpec,
  LURE_VISUAL_SPECS,
  type LureVisualCategory,
  type LureVisualSpec,
} from './gear/LureBuilder';

export {
  buildFishingLineRig,
  type FishingLineRig,
} from './gear/LineRenderer';

// Coastal, harbor & river props
export {
  buildLighthouse,
  buildPierSection,
  getTetrapodGeometry,
  buildBreakwaterTetrapods,
  type LighthouseRig,
} from './props/HarborProps';

export {
  buildFishingBoat,
  buildRowingSkiff,
  animateBoatBob,
  disposePropGroup,
  type FishingBoatOptions,
} from './props/BoatProps';

export {
  buildTackleShop,
  buildFishMarketStall,
  buildCoastalHouse,
} from './props/BuildingProps';

export {
  buildJapanesePine,
  buildBroadleafTree,
  getCoastalRockGeometry,
  buildCoastalRock,
  buildCoastalRocksInstanced,
  buildRiverReeds,
} from './props/NatureProps';

export {
  buildBench,
  buildStreetlight,
  buildBollard,
  buildLifeRingPost,
  buildCoolerBox,
  buildVendingMachine,
  buildNoticeSign,
  type StreetlightRig,
} from './props/StreetProps';

export {
  buildRiverBridge,
  buildRiverCulvert,
  buildRiverBush,
  buildBambooCluster,
} from './props/RiverProps';

export {
  buildSeaCaveArch,
  buildCoastalCliffCluster,
  buildIslandDock,
  buildToriiGate,
  buildStoneLantern,
} from './props/IslandProps';

// Procedural SVG icons
export {
  getSvgIcon,
  type GameIconId,
} from './icons/SvgIconBank';
