import { WORLD_HALF_SIZE, type BiomeId } from '../../data/locations';

// Deterministic lightweight value noise (no external dependencies)
function hash2(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return value;
}

export interface BiomeWeights {
  himalayas: number;
  plains: number;
  deccan: number;
  ghats: number;
  coastal: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function getBiomeWeights(x: number, z: number): BiomeWeights {
  // North (z < -620): Himalayas (Ladakh, Kashmir, Shimla, Sikkim)
  const himalayas = clamp01((-z - 500) / 720);
  // South (z > 620): Coastal Neon City & Sea-Link (Mumbai, Goa, Chennai)
  const coastal = clamp01((z - 620) / 620);
  // West/Central (Jaipur plateau / Deccan) & East (Jagannath plateau)
  const deccanW = clamp01((-x - 680) / 620) * clamp01(1 - Math.abs(z - 220) / 780);
  const deccanE = clamp01((x - 860) / 560) * clamp01(1 - Math.abs(z - 680) / 780);
  const deccan = clamp01(deccanW + deccanE);
  // Foothills / Western Ghats (Dehradun, Goa hills, SW corridor)
  const ghats =
    clamp01(1 - Math.hypot((x - 420) / 480, (z + 700) / 400)) * 0.8 +
    clamp01(1 - Math.hypot((x + 1140) / 460, (z - 1220) / 480)) * 0.85;
  const sumOther = himalayas + coastal + deccan + ghats;
  const plains = Math.max(0.08, 1.0 - Math.min(0.92, sumOther * 0.85));
  const total = himalayas + coastal + deccan + ghats + plains;
  return {
    himalayas: himalayas / total,
    plains: plains / total,
    deccan: deccan / total,
    ghats: ghats / total,
    coastal: coastal / total,
  };
}

export function getDominantBiome(x: number, z: number): BiomeId {
  const w = getBiomeWeights(x, z);
  const entries: [BiomeId, number][] = [
    ['himalayas', w.himalayas],
    ['plains', w.plains],
    ['deccan', w.deccan],
    ['ghats', w.ghats],
    ['coastal', w.coastal],
  ];
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}

export function getBaseTerrainHeight(x: number, z: number): number {
  const w = getBiomeWeights(x, z);
  const nBroad = fbm2D(x * 0.0014, z * 0.0014, 4);
  const nDetail = fbm2D(x * 0.0045 + 17.3, z * 0.0045 - 9.1, 3);

  // Himalayan soaring snow peaks (Ladakh & Kashmir highest)
  const ladakhBoost = clamp01(1 - Math.hypot((x + 280) / 680, (z + 1480) / 520)) * 90;
  const himalayaH = 26 + nBroad * 150 + nDetail * 42 + ladakhBoost;

  // Indo-Gangetic Plains (flat fast expressways around Delhi / Gurgaon / Punjab / Kolkata)
  const plainsH = 4 + nBroad * 7 + nDetail * 2.5;

  // Deccan & Jaipur red-rock stepped mesas
  const rawMesa = nBroad * 78 + nDetail * 14;
  const deccanH = 16 + Math.floor(rawMesa / 14) * 14 + (rawMesa % 14) * 0.25;

  // Western Ghats / Dehradun rolling hills
  const ghatsH = 12 + nBroad * 72 + nDetail * 18;

  // Coastal plains dipping to sea level near z > 1520
  let coastalH = 4 + nBroad * 14;
  if (z > 1440) {
    coastalH -= ((z - 1440) / 420) * 12;
  }

  let h =
    himalayaH * w.himalayas +
    plainsH * w.plains +
    deccanH * w.deccan +
    ghatsH * w.ghats +
    coastalH * w.coastal;

  // Arabian Sea / Bay of Bengal border softening on far south edge
  if (z > 1560) {
    const seaT = clamp01((z - 1560) / 280);
    h = h * (1 - seaT) - 3.5 * seaT;
  }

  // Slight natural rim containment near world boundary
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge > WORLD_HALF_SIZE - 160) {
    h += ((edge - (WORLD_HALF_SIZE - 160)) / 160) * 38;
  }

  return h;
}

/**
 * Spatial heightfield with optional road-carving lookup registered by RoadNetwork.
 * Guarantees highways stay cleanly graded above or flush with adjacent terrain.
 */
let roadSampleFn: ((x: number, z: number) => { dist: number; roadY: number; halfWidth: number } | null) | null = null;

export function registerRoadHeightSampler(
  fn: (x: number, z: number) => { dist: number; roadY: number; halfWidth: number } | null
): void {
  roadSampleFn = fn;
}

export function getTerrainHeight(x: number, z: number): number {
  const baseH = getBaseTerrainHeight(x, z);
  if (!roadSampleFn) return baseH;
  const hit = roadSampleFn(x, z);
  if (!hit) return baseH;
  const inner = hit.halfWidth + 4.5;
  const outer = hit.halfWidth + 36;
  if (hit.dist <= inner) return hit.roadY - 0.14;
  if (hit.dist >= outer) return baseH;
  const t = smoothstep((hit.dist - inner) / (outer - inner));
  return (hit.roadY - 0.14) * (1 - t) + baseH * t;
}

/**
 * Vertex color per biome + altitude snowline for natural hyper-realistic Indian landscape blending.
 */
export function getTerrainColorRGB(x: number, z: number, height: number): [number, number, number] {
  const w = getBiomeWeights(x, z);
  const n = fbm2D(x * 0.012, z * 0.012, 2);

  // Biome base palettes (r, g, b in 0..1)
  // Himalayas: slate rock + alpine pine + crisp high-altitude snow
  const snowT = clamp01((height - 108 + (n - 0.5) * 18) / 36);
  const hR = (0.34 + n * 0.08) * (1 - snowT) + 0.90 * snowT;
  const hG = (0.37 + n * 0.08) * (1 - snowT) + 0.93 * snowT;
  const hB = (0.40 + n * 0.08) * (1 - snowT) + 0.98 * snowT;

  // Plains: Punjab mustard / lush Indo-Gangetic fields
  const punjabGold = clamp01(1 - Math.hypot((x + 880) / 520, (z + 480) / 420)) * 0.55;
  const pR = 0.28 + punjabGold * 0.36 + n * 0.08;
  const pG = 0.42 + punjabGold * 0.16 + n * 0.09;
  const pB = 0.16 + n * 0.05;

  // Deccan & Jaipur: warm terracotta / sandstone ochre
  const dR = 0.62 + n * 0.14;
  const dG = 0.39 + n * 0.10;
  const dB = 0.24 + n * 0.06;

  // Western Ghats / Dehradun: rich emerald tea estates
  const gR = 0.14 + n * 0.08;
  const gG = 0.38 + n * 0.12;
  const gB = 0.16 + n * 0.06;

  // Coastal sand & tropical verge
  const sandT = clamp01((4.5 - height) / 4.5);
  const cR = (0.24 + n * 0.06) * (1 - sandT) + 0.76 * sandT;
  const cG = (0.42 + n * 0.08) * (1 - sandT) + 0.68 * sandT;
  const cB = (0.24 + n * 0.06) * (1 - sandT) + 0.48 * sandT;

  const r = hR * w.himalayas + pR * w.plains + dR * w.deccan + gR * w.ghats + cR * w.coastal;
  const g = hG * w.himalayas + pG * w.plains + dG * w.deccan + gG * w.ghats + cG * w.coastal;
  const b = hB * w.himalayas + pB * w.plains + dB * w.deccan + gB * w.ghats + cB * w.coastal;
  return [clamp01(r), clamp01(g), clamp01(b)];
}
