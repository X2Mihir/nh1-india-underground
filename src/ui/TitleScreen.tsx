import { Car, Flame, MapPin, Play, Settings } from 'lucide-react';
import { CAR_BY_ID, CARS } from '../data/cars';
import { INDIAN_LOCATIONS } from '../data/locations';
import { formatCP } from '../data/upgrades';
import { useGameStore } from '../state/gameStore';

interface TitleScreenProps {
  onDrive: () => void;
  onGarage: () => void;
  onMap: () => void;
  onSettings: () => void;
}

export function TitleScreen({ onDrive, onGarage, onMap, onSettings }: TitleScreenProps) {
  const { chettiPoints, selectedCarId, ownedCars, defeatedBosses } = useGameStore();
  const activeCar = CAR_BY_ID[selectedCarId] ?? CARS[0];

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar: KM Developers Studio Crest + Chetti Points */}
      <div className="pointer-events-auto flex items-center justify-between gap-3">
        <div className="glass-panel flex items-center gap-2.5 rounded-xl px-3 py-1.5 shadow-xl">
          <img
            src="./km-logo.png"
            alt="KM Developers"
            className="h-8 w-auto rounded bg-white px-1.5 py-0.5 object-contain"
          />
          <div className="leading-tight">
            <div className="text-[11px] font-bold tracking-[0.18em] text-amber-400">
              KM DEVELOPERS
            </div>
            <div className="text-[9px] tracking-[0.12em] text-slate-300">
              ENGINEERING PRECISION · DRIVING INNOVATION
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="glass-panel flex items-center gap-2 rounded-xl border-amber-400/40 px-3.5 py-2 shadow-lg">
            <Flame className="h-4 w-4 text-amber-400" />
            <span className="text-xs font-black tracking-wide text-amber-300">
              {formatCP(chettiPoints)}
            </span>
          </div>
          <button
            onClick={onSettings}
            className="glass-panel flex h-9 w-9 items-center justify-center rounded-xl text-slate-200 active:scale-95"
            aria-label="Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Hero Title & Actions */}
      <div className="pointer-events-auto flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-md rounded-2xl bg-gradient-to-r from-[#07090f]/85 via-[#07090f]/55 to-transparent p-3 sm:p-4">
          <div className="mb-1 inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.18em] text-cyan-300">
            {CARS.length} CARS · {INDIAN_LOCATIONS.length} INDIAN CITIES · 5-HEAT POLICE
          </div>
          <h1 className="text-3xl font-black italic tracking-tight text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.8)] sm:text-5xl">
            NH-1: <span className="text-amber-400">INDIA</span> UNDERGROUND
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-200/90">
            Active Ride: <span className="font-bold text-white">{activeCar.name}</span> ·{' '}
            <span className="text-cyan-300">{activeCar.topSpeedKmh} km/h</span> · Garage{' '}
            {CARS.filter((car) => ownedCars.includes(car.id)).length}/{CARS.length} · Bosses {defeatedBosses.length}/5
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onGarage}
            className="glass-panel flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold tracking-wider text-white transition active:scale-95 hover:border-amber-400/60"
          >
            <Car className="h-4 w-4 text-amber-400" />
            GARAGE ({CARS.length})
          </button>
          <button
            onClick={onMap}
            className="glass-panel flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold tracking-wider text-white transition active:scale-95 hover:border-cyan-400/60"
          >
            <MapPin className="h-4 w-4 text-cyan-400" />
            INDIA MAP (14)
          </button>
          <button
            onClick={onDrive}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-6 py-3 text-sm font-black tracking-wider text-slate-950 shadow-[0_0_24px_rgba(245,179,1,0.45)] transition active:scale-95"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            DRIVE NOW
          </button>
        </div>
      </div>
    </div>
  );
}
