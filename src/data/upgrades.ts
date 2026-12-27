import type { CarSpec } from './cars';

export const CURRENCY_NAME = 'Chetti Point';
export const CURRENCY_CODE = 'CP';

export function formatCP(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-IN')} CP`;
}

export type UpgradeKey =
  | 'engine'
  | 'turbo'
  | 'transmission'
  | 'brakes'
  | 'suspension'
  | 'tires'
  | 'nitro';

export interface UpgradeLevels {
  engine: number;
  turbo: number;
  transmission: number;
  brakes: number;
  suspension: number;
  tires: number;
  nitro: number;
}

export const DEFAULT_UPGRADES: UpgradeLevels = {
  engine: 0,
  turbo: 0,
  transmission: 0,
  brakes: 0,
  suspension: 0,
  tires: 0,
  nitro: 0,
};

export const UPGRADE_TIERS = ['Stock', 'Street', 'Sport', 'Pro', 'Super', 'Ultimate'] as const;

export const UPGRADE_META: {
  key: UpgradeKey;
  label: string;
  shortDesc: string;
  baseCost: number;
}[] = [
  { key: 'engine', label: 'Engine Block', shortDesc: 'Top speed & horsepower', baseCost: 1200 },
  { key: 'turbo', label: 'Turbo / Induction', shortDesc: 'Mid-range pull & BOV sound', baseCost: 1400 },
  { key: 'transmission', label: 'Transmission', shortDesc: 'Faster shifts & sharper launch', baseCost: 1100 },
  { key: 'brakes', label: 'Carbon Brakes', shortDesc: 'Stopping power into hairpins', baseCost: 900 },
  { key: 'suspension', label: 'Coil Suspension', shortDesc: 'Stability & off-road control', baseCost: 1000 },
  { key: 'tires', label: 'All-Weather Tires', shortDesc: 'Dry, monsoon & snow grip', baseCost: 1150 },
  { key: 'nitro', label: 'Nitrous (NOS)', shortDesc: 'Boost thrust & flame tank', baseCost: 1300 },
];

export function getUpgradeCost(car: CarSpec, key: UpgradeKey, currentLevel: number): number {
  if (currentLevel >= 5) return 0;
  const meta = UPGRADE_META.find((u) => u.key === key)!;
  const tierMult = [1, 1.8, 3.2, 5.2, 8.0][car.tier - 1] ?? 1;
  const levelMult = [1, 1.6, 2.4, 3.6, 5.2][currentLevel] ?? 1;
  return Math.round((meta.baseCost * tierMult * levelMult) / 50) * 50;
}

export interface EffectiveStats {
  topSpeedKmh: number;
  accel0to100: number;
  horsepower: number;
  grip: number;
  weatherGripBonus: number;
  braking: number;
  nitroPower: number;
  nitroDuration: number;
  handlingRating: number; // 0..100 display
  speedRating: number;
  accelRating: number;
  brakeRating: number;
  overallRating: number;
}

export function computeEffectiveStats(car: CarSpec, upgrades: UpgradeLevels): EffectiveStats {
  const e = upgrades.engine;
  const t = upgrades.turbo;
  const tr = upgrades.transmission;
  const b = upgrades.brakes;
  const s = upgrades.suspension;
  const ti = upgrades.tires;
  const n = upgrades.nitro;

  const topSpeedKmh = Math.round(car.topSpeedKmh * (1 + e * 0.042 + t * 0.025 + tr * 0.012));
  const horsepower = Math.round(car.horsepower * (1 + e * 0.085 + t * 0.068));
  const accel0to100 = Math.max(
    1.55,
    Number((car.accel0to100 * (1 - (e * 0.032 + t * 0.03 + tr * 0.028))).toFixed(2))
  );
  const grip = Number((car.grip * (1 + ti * 0.055 + s * 0.025)).toFixed(3));
  const weatherGripBonus = Number((ti * 0.048 + s * 0.015).toFixed(3));
  const braking = Number((car.braking * (1 + b * 0.065 + ti * 0.02)).toFixed(3));
  const nitroPower = Number((1.28 + n * 0.075).toFixed(3));
  const nitroDuration = Number((car.nitroCapacity * (1 + n * 0.14)).toFixed(2));

  const speedRating = Math.min(100, Math.round(((topSpeedKmh - 160) / 360) * 100));
  const accelRating = Math.min(100, Math.round(((9.5 - accel0to100) / 8.0) * 100));
  const handlingRating = Math.min(100, Math.round(((grip - 0.65) / 0.85) * 100));
  const brakeRating = Math.min(100, Math.round(((braking - 0.65) / 0.95) * 100));
  const overallRating = Math.round((speedRating + accelRating + handlingRating + brakeRating) / 4);

  return {
    topSpeedKmh,
    accel0to100,
    horsepower,
    grip,
    weatherGripBonus,
    braking,
    nitroPower,
    nitroDuration,
    handlingRating,
    speedRating,
    accelRating,
    brakeRating,
    overallRating,
  };
}

export type PaintFinish = 'satin' | 'metallic' | 'matte' | 'pearl' | 'chrome';

export interface PaintSwatch {
  name: string;
  hex: string;
  finish: PaintFinish;
  cost: number;
}

export const PAINT_SWATCHES: PaintSwatch[] = [
  { name: 'Clay red', hex: '#a24138', finish: 'satin', cost: 0 },
  { name: 'Monsoon blue', hex: '#486884', finish: 'satin', cost: 0 },
  { name: 'Warm stone', hex: '#c7bdaa', finish: 'satin', cost: 0 },
  { name: 'Forest green', hex: '#3d655a', finish: 'satin', cost: 0 },
  { name: 'Carbon grey', hex: '#454f59', finish: 'satin', cost: 0 },
  { name: 'Chalk white', hex: '#dfdfd9', finish: 'satin', cost: 0 },
  { name: 'Delhi Crimson', hex: '#e11d48', finish: 'metallic', cost: 0 },
  { name: 'Glacier White', hex: '#f8fafc', finish: 'pearl', cost: 0 },
  { name: 'Midnight Obsidian', hex: '#0a0a0c', finish: 'metallic', cost: 0 },
  { name: 'Steel Slate', hex: '#475569', finish: 'metallic', cost: 0 },
  { name: 'Mumbai Cobalt', hex: '#1d4ed8', finish: 'metallic', cost: 800 },
  { name: 'Sea-Link Cyan', hex: '#06b6d4', finish: 'pearl', cost: 1000 },
  { name: 'Goa Sunset Orange', hex: '#f97316', finish: 'metallic', cost: 900 },
  { name: 'Jaipur Rose Gold', hex: '#e11d74', finish: 'pearl', cost: 1200 },
  { name: 'Punjab Mustard', hex: '#eab308', finish: 'metallic', cost: 850 },
  { name: 'Ghats Emerald', hex: '#059669', finish: 'metallic', cost: 950 },
  { name: 'Ladakh Ice Blue', hex: '#7dd3fc', finish: 'pearl', cost: 1100 },
  { name: 'Shimla Pine', hex: '#14532d', finish: 'metallic', cost: 900 },
  { name: 'Saffron Velocity', hex: '#ea580c', finish: 'pearl', cost: 1200 },
  { name: 'Stealth Matte Black', hex: '#111827', finish: 'matte', cost: 1500 },
  { name: 'Matte Gunmetal', hex: '#334155', finish: 'matte', cost: 1400 },
  { name: 'Matte Desert Sand', hex: '#b45309', finish: 'matte', cost: 1400 },
  { name: 'Matte Army Olive', hex: '#3f6212', finish: 'matte', cost: 1400 },
  { name: 'Matte Blood Red', hex: '#7f1d1d', finish: 'matte', cost: 1600 },
  { name: 'Royal Violet', hex: '#6d28d9', finish: 'pearl', cost: 1700 },
  { name: 'Neon Lime SVJ', hex: '#84cc16', finish: 'pearl', cost: 1800 },
  { name: 'KM Executive Navy', hex: '#0f172a', finish: 'pearl', cost: 1500 },
  { name: 'KM Gold Edition', hex: '#c89b3c', finish: 'metallic', cost: 2500 },
  { name: 'Liquid Chrome', hex: '#e2e8f0', finish: 'chrome', cost: 3500 },
  { name: 'Rose Chrome', hex: '#fda4af', finish: 'chrome', cost: 3800 },
];

export const RIM_STYLES = [
  { id: 0, name: 'Stock Alloy', cost: 0 },
  { id: 1, name: '5-Spoke Sport', cost: 900 },
  { id: 2, name: 'Twin-Spoke Forge', cost: 1400 },
  { id: 3, name: 'Mesh BBS Style', cost: 1800 },
  { id: 4, name: 'Deep Dish Turbo', cost: 2400 },
  { id: 5, name: 'Carbon Aero Blade', cost: 3200 },
];

export const SPOILER_STYLES = [
  { id: 0, name: 'Clean Deck', cost: 0 },
  { id: 1, name: 'Lip Spoiler', cost: 600 },
  { id: 2, name: 'Street Ducktail', cost: 1100 },
  { id: 3, name: 'Sport Touring', cost: 1600 },
  { id: 4, name: 'GT High Wing', cost: 2400 },
  { id: 5, name: 'Swan-Neck Aero', cost: 3500 },
];

export const UNDERGLOW_COLORS = [
  { name: 'Off', hex: '' },
  { name: 'Electric Cyan', hex: '#00e5ff' },
  { name: 'KM Gold', hex: '#c89b3c' },
  { name: 'Racing Red', hex: '#ff2d55' },
  { name: 'Neon Lime', hex: '#39ff14' },
  { name: 'Cyber Violet', hex: '#a855f7' },
  { name: 'Sunset Amber', hex: '#fb923c' },
  { name: 'Ice White', hex: '#f8fafc' },
];

export const WINDOW_TINTS = [
  { id: 0, name: 'Clear (0%)', opacity: 0.42 },
  { id: 1, name: 'Light Smoke', opacity: 0.62 },
  { id: 2, name: 'Dark VIP', opacity: 0.80 },
  { id: 3, name: 'Limo Black', opacity: 0.94 },
];

export const INDIAN_RTO_PREFIXES = [
  { code: 'DL 3C', label: 'Delhi' },
  { code: 'HR 26', label: 'Gurgaon' },
  { code: 'MH 01', label: 'Mumbai' },
  { code: 'HP 01', label: 'Shimla' },
  { code: 'UK 07', label: 'Dehradun' },
  { code: 'GA 03', label: 'Goa' },
  { code: 'LA 01', label: 'Ladakh' },
  { code: 'PB 10', label: 'Punjab' },
  { code: 'RJ 14', label: 'Jaipur' },
  { code: 'JK 01', label: 'Kashmir' },
  { code: 'TN 09', label: 'Chennai' },
  { code: 'OD 02', label: 'Jagannath / Puri' },
  { code: 'WB 02', label: 'Kolkata' },
  { code: 'SK 01', label: 'Sikkim' },
  { code: 'KA 05', label: 'Bengaluru' },
  { code: 'TS 09', label: 'Hyderabad' },
  { code: 'GJ 01', label: 'Ahmedabad' },
  { code: 'KL 07', label: 'Kochi' },
  { code: 'UP 16', label: 'Noida' },
  { code: 'CH 01', label: 'Chandigarh' },
];

export interface CarCustomization {
  paintColor: string;
  paintFinish: PaintFinish;
  rimStyle: number;
  spoilerStyle: number;
  underglow: string;
  windowTint: number;
  plateState: string;
  plateNumber: string;
}

export function createDefaultCustomization(car: CarSpec): CarCustomization {
  return {
    paintColor: car.defaultColor,
    paintFinish: 'satin',
    rimStyle: 0,
    spoilerStyle: car.visual.defaultSpoiler,
    underglow: '',
    windowTint: 1,
    plateState: 'DL 3C',
    plateNumber: '0001',
  };
}
