import { defaultQuality } from '../engine/renderBudget';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CAR_BY_ID, CARS } from '../data/cars';
import type { WeatherId } from '../data/locations';
import {
  DEFAULT_UPGRADES,
  createDefaultCustomization,
  getUpgradeCost,
  type CarCustomization,
  type UpgradeKey,
  type UpgradeLevels,
} from '../data/upgrades';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type ControlScheme = 'buttons' | 'wheel' | 'gyro';
export type CameraMode = '3rd' | '1st' | '2nd' | 'hood';
export type ScreenMode = 'title' | 'drive' | 'garage' | 'map' | 'settings';

export interface CarConfig {
  upgrades: UpgradeLevels;
  customization: CarCustomization;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  graphicsQualityChosen?: boolean;
  satinDefaults?: boolean;
  controlScheme: ControlScheme;
  autoAccelerate: boolean;
  gyroSensitivity: number;
  cameraMode: CameraMode;
  masterVolume: number;
  engineVolume: number;
  sfxVolume: number;
  hapticsEnabled: boolean;
  weatherOverride: 'auto' | WeatherId;
}

export interface CareerStats {
  maxSpeedKmh: number;
  totalDriftCP: number;
  longestDriftScore: number;
  highestHeatEscaped: number;
  copsBusted: number;
  nearMisses: number;
  totalDistanceKm: number;
}

export interface EventResult {
  title: string;
  subtitle: string;
  won: boolean;
  rewardCP: number;
  bonusCP: number;
  metricLabel: string;
  metricValue: string;
}

export interface LiveHUDData {
  speedKmh: number;
  rpm: number; // 0..1
  gear: number; // -1 = R, 0 = N, 1..9
  nitro: number; // 0..1
  nitroActive: boolean;
  drifting: boolean;
  driftCombo: number;
  locationId: string;
  locationName: string;
  stateName: string;
  biomeName: string;
  weather: WeatherId;
  headingRad: number;
  playerX: number;
  playerZ: number;
  heatLevel: number; // 0..5
  pursuitState: 'patrol' | 'pursuit' | 'cooldown' | 'busted';
  bountyCP: number;
  cooldownPct: number; // 0..1
  bustedPct: number; // 0..1
  spikeAlert: boolean;
  helicopterActive: boolean;
  activeEventTitle: string | null;
  activeEventProgress: string | null;
  activeEventPosition: number | null;
  activeEventTotal: number | null;
  eventDistanceM: number;
  toastText: string | null;
  toastColor: string;
  cops: { x: number; z: number }[];
  rivals: { x: number; z: number }[];
  checkpoint: { x: number; z: number } | null;
  fps: number;
  offroad: boolean;
}

export const INITIAL_HUD: LiveHUDData = {
  speedKmh: 0,
  rpm: 0.12,
  gear: 1,
  nitro: 1,
  nitroActive: false,
  drifting: false,
  driftCombo: 0,
  locationId: 'delhi',
  locationName: 'Delhi',
  stateName: 'NCT Delhi',
  biomeName: 'Indo-Gangetic Plains & NH-1',
  weather: 'sunset',
  headingRad: 0,
  playerX: 0,
  playerZ: -180,
  heatLevel: 0,
  pursuitState: 'patrol',
  bountyCP: 0,
  cooldownPct: 0,
  bustedPct: 0,
  spikeAlert: false,
  helicopterActive: false,
  activeEventTitle: null,
  activeEventProgress: null,
  activeEventPosition: null,
  activeEventTotal: null,
  eventDistanceM: 0,
  toastText: null,
  toastColor: '#f5b301',
  cops: [],
  rivals: [],
  checkpoint: null,
  fps: 60,
  offroad: false,
};

interface GameStoreState {
  // Persisted career data
  chettiPoints: number; // CP — Chetti Points currency
  ownedCars: string[];
  selectedCarId: string;
  carConfigs: Record<string, CarConfig>;
  completedEvents: string[];
  defeatedBosses: string[];
  careerStats: CareerStats;
  settings: GameSettings;

  // Ephemeral UI state
  screen: ScreenMode;
  activeEventResult: EventResult | null;

  // Actions
  setScreen: (screen: ScreenMode) => void;
  addCP: (amount: number) => void;
  buyCar: (carId: string) => boolean;
  selectCar: (carId: string) => void;
  upgradeCar: (carId: string, part: UpgradeKey) => boolean;
  setCustomization: (carId: string, patch: Partial<CarCustomization>) => void;
  markEventComplete: (eventId: string, isBoss: boolean) => void;
  updateStats: (patch: Partial<CareerStats>) => void;
  updateSettings: (patch: Partial<GameSettings>) => void;
  setEventResult: (res: EventResult | null) => void;
  resetSave: () => void;
  getCarConfig: (carId: string) => CarConfig;
}

const initialCarConfigs: Record<string, CarConfig> = {};
for (const c of CARS) {
  initialCarConfigs[c.id] = {
    upgrades: { ...DEFAULT_UPGRADES },
    customization: createDefaultCustomization(c),
  };
}

const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: defaultQuality(),
  satinDefaults: true,
  controlScheme: 'buttons',
  autoAccelerate: false,
  gyroSensitivity: 1.4,
  cameraMode: '3rd',
  masterVolume: 0.75,
  engineVolume: 0.7,
  sfxVolume: 0.8,
  hapticsEnabled: true,
  weatherOverride: 'auto',
};

const DEFAULT_STATS: CareerStats = {
  maxSpeedKmh: 0,
  totalDriftCP: 0,
  longestDriftScore: 0,
  highestHeatEscaped: 0,
  copsBusted: 0,
  nearMisses: 0,
  totalDistanceKm: 0,
};

export const useGameStore = create<GameStoreState>()(
  persist(
    (set, get) => ({
      chettiPoints: 5000, // Starter 5,000 Chetti Points (CP)
      ownedCars: ['swyft-rs'],
      selectedCarId: 'swyft-rs',
      carConfigs: initialCarConfigs,
      completedEvents: [],
      defeatedBosses: [],
      careerStats: { ...DEFAULT_STATS },
      settings: { ...DEFAULT_SETTINGS },

      screen: 'title',
      activeEventResult: null,

      setScreen: (screen) => set({ screen }),

      addCP: (amount) =>
        set((s) => ({ chettiPoints: Math.max(0, Math.round(s.chettiPoints + amount)) })),

      buyCar: (carId) => {
        const car = CAR_BY_ID[carId];
        if (!car) return false;
        const st = get();
        if (st.ownedCars.includes(carId)) {
          set({ selectedCarId: carId });
          return true;
        }
        if (st.chettiPoints < car.cost) return false;
        set({
          chettiPoints: st.chettiPoints - car.cost,
          ownedCars: [...st.ownedCars, carId],
          selectedCarId: carId,
        });
        return true;
      },

      selectCar: (carId) => {
        const st = get();
        if (st.ownedCars.includes(carId)) {
          set({ selectedCarId: carId });
        }
      },

      upgradeCar: (carId, part) => {
        const car = CAR_BY_ID[carId];
        if (!car) return false;
        const st = get();
        const cfg = st.getCarConfig(carId);
        const curLevel = cfg.upgrades[part];
        if (curLevel >= 5) return false;
        const cost = getUpgradeCost(car, part, curLevel);
        if (st.chettiPoints < cost) return false;
        set({
          chettiPoints: st.chettiPoints - cost,
          carConfigs: {
            ...st.carConfigs,
            [carId]: {
              ...cfg,
              upgrades: { ...cfg.upgrades, [part]: curLevel + 1 },
            },
          },
        });
        return true;
      },

      setCustomization: (carId, patch) => {
        const st = get();
        const cfg = st.getCarConfig(carId);
        set({
          carConfigs: {
            ...st.carConfigs,
            [carId]: {
              ...cfg,
              customization: { ...cfg.customization, ...patch },
            },
          },
        });
      },

      markEventComplete: (eventId, isBoss) =>
        set((s) => ({
          completedEvents: s.completedEvents.includes(eventId)
            ? s.completedEvents
            : [...s.completedEvents, eventId],
          defeatedBosses:
            isBoss && !s.defeatedBosses.includes(eventId)
              ? [...s.defeatedBosses, eventId]
              : s.defeatedBosses,
        })),

      updateStats: (patch) =>
        set((s) => ({
          careerStats: {
            maxSpeedKmh: Math.max(s.careerStats.maxSpeedKmh, patch.maxSpeedKmh ?? 0),
            totalDriftCP: s.careerStats.totalDriftCP + (patch.totalDriftCP ?? 0),
            longestDriftScore: Math.max(
              s.careerStats.longestDriftScore,
              patch.longestDriftScore ?? 0
            ),
            highestHeatEscaped: Math.max(
              s.careerStats.highestHeatEscaped,
              patch.highestHeatEscaped ?? 0
            ),
            copsBusted: s.careerStats.copsBusted + (patch.copsBusted ?? 0),
            nearMisses: s.careerStats.nearMisses + (patch.nearMisses ?? 0),
            totalDistanceKm: Number(
              (s.careerStats.totalDistanceKm + (patch.totalDistanceKm ?? 0)).toFixed(2)
            ),
          },
        })),

      updateSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, ...patch } })),

      setEventResult: (res) => set({ activeEventResult: res }),

      resetSave: () => {
        const freshConfigs: Record<string, CarConfig> = {};
        for (const c of CARS) {
          freshConfigs[c.id] = {
            upgrades: { ...DEFAULT_UPGRADES },
            customization: createDefaultCustomization(c),
          };
        }
        set({
          chettiPoints: 5000,
          ownedCars: ['swyft-rs'],
          selectedCarId: 'swyft-rs',
          carConfigs: freshConfigs,
          completedEvents: [],
          defeatedBosses: [],
          careerStats: { ...DEFAULT_STATS },
          settings: { ...DEFAULT_SETTINGS },
          activeEventResult: null,
        });
      },

      getCarConfig: (carId) => {
        const st = get();
        const existing = st.carConfigs[carId];
        if (existing) return existing;
        const car = CAR_BY_ID[carId] ?? CARS[0];
        return {
          upgrades: { ...DEFAULT_UPGRADES },
          customization: createDefaultCustomization(car),
        };
      },
    }),
    {
      name: 'nh1_india_underground_v1',
      merge: (saved, current) => {
        const old = saved as Partial<typeof current> | undefined;
        const restored = { ...current, ...old };
        const settings = { ...current.settings, ...old?.settings };
        if (!settings.graphicsQualityChosen && settings.graphicsQuality === 'high') {
          settings.graphicsQuality = defaultQuality();
        }
        restored.settings = settings;
        // Keep purchases for the larger roster in the save, including hidden cars.
        restored.carConfigs = { ...current.carConfigs, ...old?.carConfigs };
        // Migrate only untouched stock paint, keeping existing garage purchases.
        if (old?.settings && !old.settings.satinDefaults) {
          const original: Record<string, string> = {
            'swyft-rs': '#e11d48',
            'i20-nline': '#2563eb',
            'coopr-jcw': '#0f766e',
            'bavaria-m340i': '#1d4ed8',
            'supraa-gr': '#ea580c',
            'bavaria-m2': '#38bdf8',
            'bavaria-m4': '#4ade80',
            'bavaria-m5': '#14532d',
            'audii-r8': '#3b82f6',
            'porsha-911gt3': '#f8fafc',
            'lambor-huracan': '#0ea5e9',
            'lambor-revuelto': '#f97316',
            'porsha-918': '#94a3b8',
            'paganii-huayra': '#38bdf8',
            'koenigs-jesko': '#f8fafc',
          };
          for (const car of CARS) {
            const savedCar = old.carConfigs?.[car.id];
            const paint = savedCar?.customization;
            if (savedCar && paint?.paintFinish === 'metallic' && paint.paintColor === original[car.id]) {
              restored.carConfigs[car.id] = {
                ...savedCar, customization: { ...paint, paintFinish: 'satin', paintColor: car.defaultColor },
              };
            }
          }
          restored.settings.satinDefaults = true;
        }
        if (!CAR_BY_ID[restored.selectedCarId] || !restored.ownedCars.includes(restored.selectedCarId)) {
          restored.selectedCarId = current.selectedCarId;
        }
        return restored;
      },
      partialize: (s) => ({
        chettiPoints: s.chettiPoints,
        ownedCars: s.ownedCars,
        selectedCarId: s.selectedCarId,
        carConfigs: s.carConfigs,
        completedEvents: s.completedEvents,
        defeatedBosses: s.defeatedBosses,
        careerStats: s.careerStats,
        settings: s.settings,
      }),
    }
  )
);
