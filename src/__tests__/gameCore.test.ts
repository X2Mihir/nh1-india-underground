import { describe, expect, it } from 'vitest';
import { CAR_BY_ID, CARS } from '../data/cars';
import { GAME_EVENTS } from '../data/events';
import { INDIAN_LOCATIONS } from '../data/locations';
import {
  CURRENCY_CODE,
  CURRENCY_NAME,
  DEFAULT_UPGRADES,
  computeEffectiveStats,
  formatCP,
  getUpgradeCost,
} from '../data/upgrades';
import { getBiomeWeights, getTerrainHeight } from '../engine/world/IndianTerrain';
import { WEATHER_PRESETS } from '../engine/weather/WeatherSystem';

describe('NH-1: India Underground Core Systems', () => {
  it('contains 51 unique cars including Swyft RS starter, Wagon-R, G-Wagon 63 & requested Indian icons', () => {
    expect(CARS.length).toBe(51);
    const ids = new Set(CARS.map((c) => c.id));
    expect(ids.size).toBe(51);

    // Free starter
    expect(CAR_BY_ID['swyft-rs']).toBeDefined();
    expect(CAR_BY_ID['swyft-rs'].cost).toBe(0);

    // Requested additions & icons
    expect(CAR_BY_ID['wagon-r'].name).toContain('Wagon-R');
    expect(CAR_BY_ID['wagon-r'].visual.archetype).toBe('tallboy-hatch');
    expect(CAR_BY_ID['merced-g63'].name).toContain('G-Wagon');
    expect(CAR_BY_ID['merced-g63'].visual.spareTire).toBe(true);
    expect(CAR_BY_ID['thaar-roxx']).toBeDefined();
    expect(CAR_BY_ID['fortunr-legenda']).toBeDefined();
    expect(CAR_BY_ID['skorpion-n']).toBeDefined();
    expect(CAR_BY_ID['kretta-n']).toBeDefined();
    expect(CAR_BY_ID['slaviya-gt']).toBeDefined();
  });

  it('uses Chetti Point (CP) currency everywhere', () => {
    expect(CURRENCY_NAME).toBe('Chetti Point');
    expect(CURRENCY_CODE).toBe('CP');
    expect(formatCP(25000)).toContain('CP');
  });

  it('maps all 14 requested Indian states and cities', () => {
    const required = [
      'delhi',
      'gurgaon',
      'mumbai',
      'shimla',
      'dehradun',
      'goa',
      'ladakh',
      'punjab',
      'jaipur',
      'kashmir',
      'chennai',
      'jagannath',
      'kolkata',
      'sikkim',
    ];
    const present = new Set(INDIAN_LOCATIONS.map((l) => l.id));
    for (const id of required) {
      expect(present.has(id), `Missing city/state: ${id}`).toBe(true);
    }
    expect(INDIAN_LOCATIONS.length).toBe(14);
  });

  it('computes monotonically improving performance upgrades & costs', () => {
    const car = CAR_BY_ID['swyft-rs'];
    const stock = computeEffectiveStats(car, DEFAULT_UPGRADES);
    const maxed = computeEffectiveStats(car, {
      engine: 5,
      turbo: 5,
      transmission: 5,
      brakes: 5,
      suspension: 5,
      tires: 5,
      nitro: 5,
    });
    expect(maxed.topSpeedKmh).toBeGreaterThan(stock.topSpeedKmh);
    expect(maxed.horsepower).toBeGreaterThan(stock.horsepower);
    expect(maxed.accel0to100).toBeLessThan(stock.accel0to100);
    expect(maxed.grip).toBeGreaterThan(stock.grip);
    expect(maxed.weatherGripBonus).toBeGreaterThan(0.25);
    expect(getUpgradeCost(car, 'engine', 4)).toBeGreaterThan(getUpgradeCost(car, 'engine', 0));
    expect(getUpgradeCost(car, 'engine', 5)).toBe(0);
  });

  it('provides finite Indian terrain elevations & normalized biome weights for all 14 cities', () => {
    for (const loc of INDIAN_LOCATIONS) {
      const h = getTerrainHeight(loc.x, loc.z);
      expect(Number.isFinite(h)).toBe(true);
      const w = getBiomeWeights(loc.x, loc.z);
      const sum = w.himalayas + w.plains + w.deccan + w.ghats + w.coastal;
      expect(sum).toBeCloseTo(1.0, 4);
    }
    // Ladakh should be significantly higher than Mumbai
    const ladakhH = getTerrainHeight(-280, -1480);
    const mumbaiH = getTerrainHeight(-640, 1080);
    expect(ladakhH).toBeGreaterThan(mumbaiH + 60);
  });

  it('defines distinct physics grip curves across dry, monsoon, fog, dust, and snow weather', () => {
    expect(WEATHER_PRESETS.sunny.gripMult).toBe(1.0);
    expect(WEATHER_PRESETS.monsoon.gripMult).toBeLessThan(WEATHER_PRESETS.sunny.gripMult);
    expect(WEATHER_PRESETS.snow.gripMult).toBeLessThan(WEATHER_PRESETS.monsoon.gripMult);
    expect(WEATHER_PRESETS.monsoon.roadRoughness).toBeLessThan(0.2);
  });

  it('ships 25 open-world events plus 5 regional boss duels (30 total)', () => {
    expect(GAME_EVENTS.length).toBe(30);
    expect(GAME_EVENTS.filter((e) => e.type === 'boss').length).toBe(5);
    expect(GAME_EVENTS.filter((e) => e.type === 'race').length).toBe(10);
    expect(GAME_EVENTS.filter((e) => e.type === 'drift').length).toBe(5);
    expect(GAME_EVENTS.filter((e) => e.type === 'speedtrap').length).toBe(5);
    expect(GAME_EVENTS.filter((e) => e.type === 'pursuit').length).toBe(5);
  });
});
