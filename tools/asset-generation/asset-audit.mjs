import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');
const require = createRequire(import.meta.url);

// Verify all files listed in docs/ASSET_MANIFEST.md under src/assets/ exist
const manifestPath = path.join(rootDir, 'docs', 'ASSET_MANIFEST.md');
const manifestText = fs.readFileSync(manifestPath, 'utf8');
const assetPaths = Array.from(manifestText.matchAll(/`(src\/assets\/[^`*]+)`/g)).map((m) => m[1]);

const missingFiles = assetPaths.filter((rel) => !fs.existsSync(path.join(rootDir, rel)));
if (missingFiles.length > 0) {
  console.error('Missing manifest files:', missingFiles);
  process.exit(1);
}

// Use esbuild (bundled with Vite) to evaluate src/assets/index.ts in Node
let esbuild;
try {
  esbuild = require(path.join(rootDir, 'node_modules', 'esbuild'));
} catch {
  console.log('Manifest file check passed:', assetPaths.length, 'files present (esbuild unavailable for geometry audit).');
  process.exit(0);
}

const tmpBundle = path.join(rootDir, 'tools', 'asset-generation', '.audit-bundle.mjs');
await esbuild.build({
  entryPoints: [path.join(rootDir, 'src', 'assets', 'index.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: tmpBundle,
  external: ['three'],
  logLevel: 'silent',
});

const assets = await import(`file:///${tmpBundle.replace(/\\/g, '/')}?t=${Date.now()}`);
fs.unlinkSync(tmpBundle);

const budgets = [];
const record = (name, obj, maxTris) => {
  const tris = assets.countTriangles(obj);
  budgets.push({ name, tris, maxTris, ok: tris > 0 && tris <= maxTris });
};

// 1. Angler & NPCs
const angler = assets.buildCharacterRig();
const anglerAnim = new assets.AnglerAnimator();
anglerAnim.update(angler, 0.016, { state: 'fight', tension: 0.75, rodBend: 0.65 });
record('AnglerRig', angler.root, 3000);

for (const arch of ['tackle_shopkeeper', 'fish_market_chef', 'harbor_elder', 'tourist_angler', 'restaurant_owner']) {
  const npc = assets.buildNpcRig(arch);
  assets.animateNpcIdle(npc, 1.2);
  record(`NPC:${arch}`, npc.root, 2500);
  npc.dispose();
}

// 2. All 24 Fish Species
const fishDataSrc = fs.readFileSync(path.join(rootDir, 'src', 'data', 'fishData.ts'), 'utf8');
const dataFishIds = Array.from(fishDataSrc.matchAll(/^\s*id:\s*'([^']+)'/gm)).map((m) => m[1]);
const fishAnim = new assets.FishAnimator();

for (const id of dataFishIds) {
  const fish = assets.buildFishMesh({ speciesId: id });
  fishAnim.update(fish, 'struggle', 0.4, 0.9);
  const posAttr = fish.bodyMesh.geometry.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    if (Number.isNaN(posAttr.getX(i)) || Number.isNaN(posAttr.getY(i)) || Number.isNaN(posAttr.getZ(i))) {
      throw new Error(`NaN vertex detected on fish ${id}`);
    }
  }
  record(`Fish:${id}`, fish.root, 1200);
  fish.dispose();
}

// 3. Gear (Rod, Reel, 15 Lures, Line)
const rod = assets.buildRodRig({ lengthM: 2.7, powerClass: 'M' });
rod.setBend(0.85, 0.25);
record('Gear:Rod', rod.root, 1100);

const reel = assets.buildReelRig();
reel.setCrankAngle(1.4);
record('Gear:Reel', reel.root, 900);

for (const lureType of Object.keys(assets.LURE_VISUAL_SPECS)) {
  const lure = assets.buildLureMesh(lureType);
  record(`Lure:${lureType}`, lure, 500);
}

// 4. Coastal & River Props
const lh = assets.buildLighthouse();
lh.update(0.5, 0.8);
record('Prop:Lighthouse', lh.root, 2500);

const pier = assets.buildPierSection(12, 4);
record('Prop:Pier', pier, 1200);

const boat = assets.buildFishingBoat();
record('Prop:FishingBoat', boat, 2500);

const skiff = assets.buildRowingSkiff();
record('Prop:RowingSkiff', skiff, 1200);

const shop = assets.buildTackleShop();
record('Prop:TackleShop', shop, 1500);

const market = assets.buildFishMarketStall();
record('Prop:FishMarketStall', market, 1500);

const house = assets.buildCoastalHouse(2);
record('Prop:CoastalHouse', house, 1200);

const pine = assets.buildJapanesePine(42);
record('Prop:JapanesePine', pine, 600);

const tree = assets.buildBroadleafTree(12);
record('Prop:BroadleafTree', tree, 600);

const rock = assets.buildCoastalRock(1.2);
record('Prop:CoastalRock', rock, 350);

const reeds = assets.buildRiverReeds(9);
record('Prop:RiverReeds', reeds, 500);

const bench = assets.buildBench();
record('Prop:Bench', bench, 400);

const lamp = assets.buildStreetlight();
lamp.setNightFactor(1.0);
record('Prop:Streetlight', lamp.root, 400);

const vend = assets.buildVendingMachine();
record('Prop:VendingMachine', vend, 300);

const baitfish = new assets.BaitfishSchool({ count: 48 });
baitfish.update(1.0);
record('Prop:BaitfishSchool(48)', baitfish.mesh, 1500);

// 5. Silver River & Emerald Island Props
record('River:Bridge', assets.buildRiverBridge(16, 3.2), 1200);
record('River:Culvert', assets.buildRiverCulvert(4.2), 600);
record('River:Bush', assets.buildRiverBush(7, true), 450);
record('River:Bamboo', assets.buildBambooCluster(3), 450);
record('Island:SeaCaveArch', assets.buildSeaCaveArch(11, 7.5), 1600);
record('Island:CliffCluster', assets.buildCoastalCliffCluster(5, 1.0), 800);
record('Island:Dock', assets.buildIslandDock(9, 3.2), 600);
record('Island:ToriiGate', assets.buildToriiGate(1.0), 400);
record('Island:StoneLantern', assets.buildStoneLantern(), 250);

// Clean up
angler.dispose();
rod.dispose();
reel.dispose();
lh.dispose();
baitfish.dispose();
const cacheStats = assets.sharedAssetCache.getStats();
assets.sharedAssetCache.disposeAll();

const failures = budgets.filter((b) => !b.ok);
console.log(`Audited ${budgets.length} procedural assets | Cache: ${cacheStats.geometries} geos, ${cacheStats.materials} mats, ${cacheStats.textures} tex`);
for (const b of budgets) {
  console.log(`  [${b.ok ? 'OK' : 'FAIL'}] ${b.name}: ${b.tris} tris (budget <= ${b.maxTris})`);
}

if (failures.length > 0) {
  console.error('Budget failures:', failures);
  process.exit(1);
}
