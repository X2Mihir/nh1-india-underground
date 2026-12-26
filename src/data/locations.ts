export type BiomeId = 'himalayas' | 'plains' | 'deccan' | 'ghats' | 'coastal';

export type WeatherId = 'sunny' | 'sunset' | 'night' | 'monsoon' | 'fog' | 'snow' | 'dust';

export interface IndianLocation {
  id: string;
  name: string;
  shortLabel: string;
  state: string;
  biome: BiomeId;
  x: number;
  z: number;
  elevationHint: number;
  defaultWeather: WeatherId;
  tagline: string;
  landmark: string;
  color: string;
  mapX: number; // Normalized 0..100 for stylized India map UI
  mapY: number; // Normalized 0..100 for stylized India map UI
}

export const WORLD_HALF_SIZE = 2000;
export const WORLD_SIZE = WORLD_HALF_SIZE * 2;

export const BIOME_META: Record<
  BiomeId,
  { name: string; color: string; groundHex: number; roadPrefix: string }
> = {
  himalayas: {
    name: 'Himalayan Mountain Passes',
    color: '#93c5fd',
    groundHex: 0x64748b,
    roadPrefix: 'NH-3',
  },
  plains: {
    name: 'Indo-Gangetic Plains & NH-1',
    color: '#fde047',
    groundHex: 0x65a30d,
    roadPrefix: 'NH-1',
  },
  deccan: {
    name: 'Deccan & Rajputana Plateau',
    color: '#fb923c',
    groundHex: 0xb45309,
    roadPrefix: 'NH-48',
  },
  ghats: {
    name: 'Western Ghats Misty Hills',
    color: '#4ade80',
    groundHex: 0x15803d,
    roadPrefix: 'NH-66',
  },
  coastal: {
    name: 'Coastal Neon Highway & Sea-Link',
    color: '#38bdf8',
    groundHex: 0x0f766e,
    roadPrefix: 'SEA-LINK',
  },
};

/**
 * All 14 requested Indian states/cities mapped onto the 4km x 4km seamless open world.
 * -Z = North (Himalayas), +Z = South (Coastal), -X = West, +X = East.
 */
export const INDIAN_LOCATIONS: IndianLocation[] = [
  {
    id: 'ladakh',
    name: 'Ladakh',
    shortLabel: 'LADAKH',
    state: 'Ladakh UT',
    biome: 'himalayas',
    x: -280,
    z: -1480,
    elevationHint: 165,
    defaultWeather: 'snow',
    tagline: 'Highest Motorable Snow Pass',
    landmark: 'Khardung-Inspired High Pass Arch & Prayer Flags',
    color: '#7dd3fc',
    mapX: 46,
    mapY: 11,
  },
  {
    id: 'kashmir',
    name: 'Kashmir',
    shortLabel: 'KASHMIR',
    state: 'Jammu & Kashmir',
    biome: 'himalayas',
    x: -960,
    z: -1320,
    elevationHint: 118,
    defaultWeather: 'snow',
    tagline: 'Alpine Lake & Snow Valley',
    landmark: 'Dal-Inspired Glacial Lake & Pine Boulevard',
    color: '#bae6fd',
    mapX: 29,
    mapY: 14,
  },
  {
    id: 'shimla',
    name: 'Shimla',
    shortLabel: 'SHIMLA',
    state: 'Himachal Pradesh',
    biome: 'himalayas',
    x: 360,
    z: -1240,
    elevationHint: 110,
    defaultWeather: 'fog',
    tagline: 'Cedar Switchbacks & Mist',
    landmark: 'Ridge Heritage Clocktower & Cliff Hairpins',
    color: '#a5b4fc',
    mapX: 54,
    mapY: 24,
  },
  {
    id: 'sikkim',
    name: 'Sikkim',
    shortLabel: 'SIKKIM',
    state: 'Sikkim',
    biome: 'himalayas',
    x: 1180,
    z: -1160,
    elevationHint: 132,
    defaultWeather: 'monsoon',
    tagline: 'Eastern Cloud-Line Hairpins',
    landmark: 'Himalayan Monastery Spire & Mist Gate',
    color: '#67e8f9',
    mapX: 80,
    mapY: 27,
  },
  {
    id: 'dehradun',
    name: 'Dehradun',
    shortLabel: 'DEHRADUN',
    state: 'Uttarakhand',
    biome: 'ghats',
    x: 420,
    z: -680,
    elevationHint: 48,
    defaultWeather: 'fog',
    tagline: 'Himalayan Foothill Gateway',
    landmark: 'Doon Valley Arch & Pine Express Climb',
    color: '#86efac',
    mapX: 56,
    mapY: 36,
  },
  {
    id: 'punjab',
    name: 'Punjab',
    shortLabel: 'PUNJAB',
    state: 'Punjab',
    biome: 'plains',
    x: -880,
    z: -480,
    elevationHint: 8,
    defaultWeather: 'sunny',
    tagline: 'Golden NH-1 Speed Straight',
    landmark: 'Mustard Fields & Highway Dhaba Strips',
    color: '#fde047',
    mapX: 30,
    mapY: 34,
  },
  {
    id: 'delhi',
    name: 'Delhi',
    shortLabel: 'DELHI',
    state: 'NCT Delhi',
    biome: 'plains',
    x: 0,
    z: -180,
    elevationHint: 6,
    defaultWeather: 'sunset',
    tagline: 'Capital 6-Lane NH-1 Ring',
    landmark: 'India-Gate Inspired Monumental Arch',
    color: '#fbbf24',
    mapX: 48,
    mapY: 42,
  },
  {
    id: 'gurgaon',
    name: 'Gurgaon',
    shortLabel: 'GURGAON',
    state: 'Haryana',
    biome: 'plains',
    x: -420,
    z: 80,
    elevationHint: 7,
    defaultWeather: 'night',
    tagline: 'Cyber City Neon Expressway',
    landmark: 'Illuminated Glass Towers & Neon Overpass',
    color: '#38bdf8',
    mapX: 40,
    mapY: 49,
  },
  {
    id: 'jaipur',
    name: 'Jaipur',
    shortLabel: 'JAIPUR',
    state: 'Rajasthan',
    biome: 'deccan',
    x: -1160,
    z: 220,
    elevationHint: 36,
    defaultWeather: 'dust',
    tagline: 'Pink City Red-Rock Sweepers',
    landmark: 'Sandstone Palace Arch & Fortress Ramparts',
    color: '#fb7185',
    mapX: 22,
    mapY: 53,
  },
  {
    id: 'kolkata',
    name: 'Kolkata',
    shortLabel: 'KOLKATA',
    state: 'West Bengal',
    biome: 'plains',
    x: 1180,
    z: -80,
    elevationHint: 9,
    defaultWeather: 'sunset',
    tagline: 'Grand Steel Truss Span',
    landmark: 'Howrah-Inspired Cantilever Bridge',
    color: '#f59e0b',
    mapX: 79,
    mapY: 50,
  },
  {
    id: 'jagannath',
    name: 'Jagannath',
    shortLabel: 'JAGANNATH',
    state: 'Odisha (Puri)',
    biome: 'deccan',
    x: 1280,
    z: 740,
    elevationHint: 14,
    defaultWeather: 'sunny',
    tagline: 'Sacred Coastal Temple Highway',
    landmark: 'Monumental Stepped Temple Spire & Flags',
    color: '#f97316',
    mapX: 81,
    mapY: 68,
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    shortLabel: 'MUMBAI',
    state: 'Maharashtra',
    biome: 'coastal',
    x: -640,
    z: 1080,
    elevationHint: 6,
    defaultWeather: 'night',
    tagline: 'Marine Drive & Sea-Link Hub',
    landmark: 'Cable-Stayed Sea-Link Bridge & Skyline',
    color: '#00e5ff',
    mapX: 33,
    mapY: 74,
  },
  {
    id: 'goa',
    name: 'Goa',
    shortLabel: 'GOA',
    state: 'Goa',
    biome: 'ghats',
    x: -1120,
    z: 1360,
    elevationHint: 8,
    defaultWeather: 'sunset',
    tagline: 'Palm Coast Sunset Drift Strip',
    landmark: 'Coastal Palms, Beach Arch & Chicanes',
    color: '#34d399',
    mapX: 21,
    mapY: 85,
  },
  {
    id: 'chennai',
    name: 'Chennai',
    shortLabel: 'CHENNAI',
    state: 'Tamil Nadu',
    biome: 'coastal',
    x: 680,
    z: 1280,
    elevationHint: 5,
    defaultWeather: 'monsoon',
    tagline: 'Marina Coast High-Speed Deck',
    landmark: 'Coastal Lighthouse & Express Promenade',
    color: '#2dd4bf',
    mapX: 66,
    mapY: 86,
  },
];

export const LOCATION_BY_ID: Record<string, IndianLocation> = Object.fromEntries(
  INDIAN_LOCATIONS.map((loc) => [loc.id, loc])
);

export function getNearestLocation(x: number, z: number): IndianLocation {
  let best = INDIAN_LOCATIONS[0];
  let bestDist = Infinity;
  for (const loc of INDIAN_LOCATIONS) {
    const dx = x - loc.x;
    const dz = z - loc.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDist) {
      bestDist = d2;
      best = loc;
    }
  }
  return best;
}

export function getDistanceToLocation(x: number, z: number, loc: IndianLocation): number {
  return Math.hypot(x - loc.x, z - loc.z);
}

/**
 * Connected road corridors linking all 14 Indian states/cities in one seamless graph.
 * Each pair is referenced by RoadNetwork to construct smooth continuous splines.
 */
export const ROAD_LOOPS: { id: string; width: number; lanes: number; nodes: string[]; closed: boolean }[] = [
  {
    id: 'grand-nh1-ring',
    width: 18,
    lanes: 6,
    closed: true,
    nodes: [
      'delhi',
      'punjab',
      'jaipur',
      'mumbai',
      'goa',
      'chennai',
      'jagannath',
      'kolkata',
      'dehradun',
    ],
  },
  {
    id: 'himalayan-circuit',
    width: 13,
    lanes: 2,
    closed: false,
    nodes: ['punjab', 'kashmir', 'ladakh', 'shimla', 'sikkim', 'kolkata'],
  },
  {
    id: 'dehradun-shimla-link',
    width: 13,
    lanes: 2,
    closed: false,
    nodes: ['delhi', 'dehradun', 'shimla'],
  },
  {
    id: 'cyber-expressway',
    width: 16,
    lanes: 4,
    closed: false,
    nodes: ['delhi', 'gurgaon', 'mumbai'],
  },
  {
    id: 'jaipur-gurgaon-cut',
    width: 14,
    lanes: 4,
    closed: false,
    nodes: ['jaipur', 'gurgaon'],
  },
  {
    id: 'east-coast-link',
    width: 16,
    lanes: 4,
    closed: false,
    nodes: ['mumbai', 'chennai'],
  },
];
