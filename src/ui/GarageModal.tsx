import { useMemo, useState } from 'react';
import { Check, Flame, Lock, Palette, Search, Volume2, Wrench, X } from 'lucide-react';
import { CAR_BY_ID, CARS } from '../data/cars';
import {
  computeEffectiveStats,
  formatCP,
  getUpgradeCost,
  INDIAN_RTO_PREFIXES,
  PAINT_SWATCHES,
  RIM_STYLES,
  SPOILER_STYLES,
  UNDERGLOW_COLORS,
  UPGRADE_META,
  UPGRADE_TIERS,
  WINDOW_TINTS,
} from '../data/upgrades';
import type { GameEngine } from '../engine/GameEngine';
import { useGameStore } from '../state/gameStore';

interface GarageModalProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
  onClose: () => void;
}

export function GarageModal({ engineRef, onClose }: GarageModalProps) {
  const {
    chettiPoints,
    ownedCars,
    selectedCarId,
    buyCar,
    selectCar,
    upgradeCar,
    setCustomization,
    getCarConfig,
  } = useGameStore();

  const [tab, setTab] = useState<'cars' | 'upgrades' | 'visuals'>('cars');
  const [tierFilter, setTierFilter] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [search, setSearch] = useState('');
  const [previewId, setPreviewId] = useState(selectedCarId);

  const previewCar = CAR_BY_ID[previewId] ?? CARS[0];
  const owned = ownedCars.includes(previewCar.id);
  const cfg = getCarConfig(previewCar.id);
  const stats = computeEffectiveStats(previewCar, cfg.upgrades);

  const filteredCars = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CARS.filter((c) => {
      if (tierFilter !== 0 && c.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.inspiredBy.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [tierFilter, search]);

  const handleClose = () => {
    engineRef.current?.setPreviewCar(null);
    onClose();
  };

  const handleSelectPreview = (carId: string) => {
    setPreviewId(carId);
    // Show ANY clicked car (owned OR unowned!) live on the Underground Studio turntable!
    engineRef.current?.setPreviewCar(carId);
    if (ownedCars.includes(carId)) {
      selectCar(carId);
      engineRef.current?.syncPlayerCar(true);
    }
  };

  const handleBuyOrEquip = () => {
    if (owned) {
      selectCar(previewCar.id);
      engineRef.current?.setPreviewCar(null);
      engineRef.current?.syncPlayerCar(true);
      onClose();
    } else if (buyCar(previewCar.id)) {
      engineRef.current?.setPreviewCar(null);
      engineRef.current?.syncPlayerCar(true);
      engineRef.current?.revCurrentCar();
    }
  };

  return (
    <div className="pointer-events-auto absolute inset-0 flex flex-col justify-between bg-gradient-to-l from-[#070b16]/95 via-[#070b16]/60 to-transparent p-3 sm:p-5">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="glass-panel flex items-center gap-3 rounded-xl px-3.5 py-2">
          <div>
            <div className="text-[10px] font-bold tracking-[0.2em] text-amber-400">
              KM GARAGE · {CARS.filter((car) => ownedCars.includes(car.id)).length}/{CARS.length} OWNED
            </div>
            <div className="text-sm font-black italic text-white">{previewCar.name}</div>
          </div>
          <span className="rounded-md bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
            Tier {previewCar.tier}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => engineRef.current?.revCurrentCar()}
            className="glass-panel flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-cyan-300 active:scale-95"
          >
            <Volume2 className="h-3.5 w-3.5" />
            REV ({previewCar.engineType})
          </button>
          <div className="glass-panel flex items-center gap-1.5 rounded-xl border-amber-400/40 px-3 py-2">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-xs font-black text-amber-300">{formatCP(chettiPoints)}</span>
          </div>
          <button
            onClick={handleClose}
            className="glass-panel flex h-9 w-9 items-center justify-center rounded-xl text-white active:scale-95"
            aria-label="Close Garage"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main split: left lets 3D rotating car breathe; right hosts scrollable garage tabs */}
      <div className="mt-2 flex flex-1 items-stretch justify-between gap-3 overflow-hidden">
        {/* Left Drag-to-Orbit Showroom Area + Compact Dyno Stats */}
        <div
          onPointerMove={(e) => {
            if (e.buttons === 1) engineRef.current?.rotateGarage(e.movementX);
          }}
          className="hidden w-64 cursor-grab flex-col justify-end pb-1 active:cursor-grabbing sm:flex"
        >
          <div className="glass-panel rounded-2xl p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-widest text-slate-300">
                TIER {previewCar.tier} · {previewCar.drivetrain} · {previewCar.engineType}
              </span>
              <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                PI {stats.overallRating}
              </span>
            </div>
            <p className="mb-2 text-[10px] leading-snug text-slate-300">{previewCar.description}</p>
            {[
              ['TOP SPEED', `${stats.topSpeedKmh} km/h`, stats.speedRating, 'bg-cyan-400'],
              ['0-100 KM/H', `${stats.accel0to100}s`, stats.accelRating, 'bg-amber-400'],
              ['HANDLING', `${stats.grip.toFixed(2)} G`, stats.handlingRating, 'bg-emerald-400'],
              ['BRAKING', `${stats.horsepower} HP`, stats.brakeRating, 'bg-rose-400'],
            ].map(([lbl, val, pct, col]) => (
              <div key={String(lbl)} className="mb-1.5">
                <div className="flex justify-between text-[9px] font-bold text-slate-300">
                  <span>{lbl}</span>
                  <span className="text-white">{val}</span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className={`h-full ${col}`} style={{ width: `${Math.max(12, Number(pct))}%` }} />
                </div>
              </div>
            ))}

            <button
              onClick={handleBuyOrEquip}
              disabled={!owned && chettiPoints < previewCar.cost}
              className={`mt-2 w-full rounded-xl py-2 text-xs font-black tracking-wider transition active:scale-95 ${
                owned
                  ? 'bg-emerald-500 text-slate-950'
                  : chettiPoints >= previewCar.cost
                    ? 'bg-amber-400 text-slate-950'
                    : 'cursor-not-allowed bg-slate-700 text-slate-400'
              }`}
            >
              {owned
                ? previewCar.id === selectedCarId
                  ? 'DRIVE SELECTED CAR'
                  : 'EQUIP & DRIVE'
                : `BUY · ${formatCP(previewCar.cost)}`}
            </button>
          </div>
        </div>

        {/* Right Panel */}
        <div className="glass-panel flex w-full max-w-lg flex-col overflow-hidden rounded-2xl">
          {/* Tabs */}
          <div className="flex border-b border-white/10 p-1.5">
            {[
              { id: 'cars', label: `CARS (${CARS.length})`, icon: Check },
              { id: 'upgrades', label: 'UPGRADES', icon: Wrench },
              { id: 'visuals', label: 'PAINT & PLATES', icon: Palette },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id as typeof tab)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-black tracking-wider ${
                  tab === id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* CARS TAB */}
          {tab === 'cars' && (
            <div className="flex flex-1 flex-col overflow-hidden p-2.5">
              <div className="mb-2 flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search make or model"
                    className="w-full rounded-lg border border-white/10 bg-slate-900/80 py-1.5 pl-8 pr-2 text-xs text-white placeholder-slate-400 outline-none focus:border-amber-400"
                  />
                </div>
                <div className="flex gap-1">
                  {[0, 1, 2, 3, 4, 5].map((t) => (
                    <button
                      key={t}
                      onClick={() => setTierFilter(t as typeof tierFilter)}
                      className={`rounded-md px-2 py-1 text-[10px] font-black ${
                        tierFilter === t
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {t === 0 ? 'ALL' : `T${t}`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="no-scrollbar grid flex-1 grid-cols-1 content-start gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
                {filteredCars.map((car) => {
                  const isOwned = ownedCars.includes(car.id);
                  const isSel = car.id === previewId;
                  return (
                    <button
                      key={car.id}
                      data-vehicle-id={car.id}
                      onClick={() => handleSelectPreview(car.id)}
                      className={`flex flex-col rounded-xl border p-2 text-left transition active:scale-[0.98] ${
                        isSel
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-white/10 bg-slate-900/65 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-[11px] font-black leading-tight text-white">
                          {car.name}
                        </span>
                        <span className="shrink-0 rounded bg-slate-800 px-1 py-0.5 text-[8px] font-bold text-slate-300">
                          T{car.tier}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[9px] text-slate-400">{car.category}</div>
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className="text-[9px] font-bold text-cyan-300">
                          {car.topSpeedKmh} km/h · {car.engineType}
                        </span>
                        {isOwned ? (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black text-emerald-300">
                            {car.id === selectedCarId ? 'ACTIVE' : 'OWNED'}
                          </span>
                        ) : (
                          <span className="flex items-center gap-0.5 text-[9px] font-black text-amber-300">
                            <Lock className="h-2.5 w-2.5" />
                            {formatCP(car.cost)}
                          </span>
                        )}
                      </div>
                      {car.featuredBadge && (
                        <span className="mt-1 self-start rounded bg-amber-400/20 px-1.5 py-0.5 text-[8px] font-black tracking-wider text-amber-300">
                          {car.featuredBadge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Mobile-width Buy/Equip button */}
              <button
                onClick={handleBuyOrEquip}
                disabled={!owned && chettiPoints < previewCar.cost}
                className="mt-2 w-full rounded-xl bg-amber-400 py-2 text-xs font-black text-slate-950 disabled:bg-slate-700 disabled:text-slate-400 sm:hidden"
              >
                {owned ? 'EQUIP & DRIVE' : `BUY · ${formatCP(previewCar.cost)}`}
              </button>
            </div>
          )}

          {/* UPGRADES TAB */}
          {tab === 'upgrades' && (
            <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto p-3">
              {!owned && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-2 text-center text-[11px] font-bold text-amber-200">
                  Buy {previewCar.name} first to unlock performance tuning.
                </div>
              )}
              {UPGRADE_META.map((u) => {
                const lvl = cfg.upgrades[u.key];
                const cost = getUpgradeCost(previewCar, u.key, lvl);
                const canBuy = owned && lvl < 5 && chettiPoints >= cost;
                return (
                  <div
                    key={u.key}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/70 p-2.5"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-white">{u.label}</span>
                        <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-bold text-cyan-300">
                          {UPGRADE_TIERS[lvl]}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">{u.shortDesc}</div>
                      <div className="mt-1.5 flex gap-1">
                        {[1, 2, 3, 4, 5].map((pip) => (
                          <div
                            key={pip}
                            className={`h-1.5 flex-1 rounded-full ${
                              pip <= lvl ? 'bg-amber-400' : 'bg-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <button
                      disabled={!canBuy}
                      onClick={() => {
                        if (upgradeCar(previewCar.id, u.key)) {
                          engineRef.current?.revCurrentCar();
                        }
                      }}
                      className={`shrink-0 rounded-lg px-3 py-2 text-[10px] font-black transition active:scale-95 ${
                        lvl >= 5
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : canBuy
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {lvl >= 5 ? 'MAX' : formatCP(cost)}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* VISUALS & INDIAN PLATES TAB */}
          {tab === 'visuals' && (
            <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto p-3">
              {/* Paint swatches */}
              <div>
                <div className="mb-1.5 text-[10px] font-black tracking-widest text-slate-300">
                  PAINT & FINISH
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {PAINT_SWATCHES.map((sw) => (
                    <button
                      key={sw.name}
                      onClick={() => {
                        setCustomization(previewCar.id, {
                          paintColor: sw.hex,
                          paintFinish: sw.finish,
                        });
                        engineRef.current?.syncPlayerCar(true);
                      }}
                      title={`${sw.name} (${sw.finish})`}
                      className={`h-7 rounded-lg border-2 ${
                        cfg.customization.paintColor === sw.hex && cfg.customization.paintFinish === sw.finish
                          ? 'border-white scale-105'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Indian RTO License Plate Editor */}
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-2.5">
                <div className="mb-1.5 text-[10px] font-black tracking-widest text-amber-300">
                  CUSTOM INDIAN RTO NUMBER PLATE
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={cfg.customization.plateState}
                    onChange={(e) => {
                      setCustomization(previewCar.id, { plateState: e.target.value });
                      engineRef.current?.syncPlayerCar(true);
                    }}
                    className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1.5 text-xs font-bold text-white outline-none"
                  >
                    {INDIAN_RTO_PREFIXES.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.code} — {p.label}
                      </option>
                    ))}
                  </select>
                  <input
                    maxLength={4}
                    value={cfg.customization.plateNumber}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
                      setCustomization(previewCar.id, { plateNumber: val });
                      engineRef.current?.syncPlayerCar(true);
                    }}
                    className="w-24 rounded-lg border border-white/15 bg-white px-2 py-1.5 text-center text-xs font-black tracking-widest text-slate-950 outline-none"
                  />
                </div>
              </div>

              {/* Spoilers */}
              <div>
                <div className="mb-1 text-[10px] font-black tracking-widest text-slate-300">
                  REAR SPOILER
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SPOILER_STYLES.map((sp) => (
                    <button
                      key={sp.id}
                      onClick={() => {
                        setCustomization(previewCar.id, { spoilerStyle: sp.id });
                        engineRef.current?.syncPlayerCar(true);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                        cfg.customization.spoilerStyle === sp.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {sp.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rims */}
              <div>
                <div className="mb-1 text-[10px] font-black tracking-widest text-slate-300">
                  ALLOY RIMS
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {RIM_STYLES.map((rm) => (
                    <button
                      key={rm.id}
                      onClick={() => {
                        setCustomization(previewCar.id, { rimStyle: rm.id });
                        engineRef.current?.syncPlayerCar(true);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                        cfg.customization.rimStyle === rm.id
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {rm.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Underglow & Tint */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="mb-1 text-[10px] font-black tracking-widest text-slate-300">
                    NEON UNDERGLOW
                  </div>
                  <div className="flex gap-1.5">
                    {UNDERGLOW_COLORS.map((ug) => (
                      <button
                        key={ug.name}
                        title={ug.name}
                        onClick={() => {
                          setCustomization(previewCar.id, { underglow: ug.hex });
                          engineRef.current?.syncPlayerCar(true);
                        }}
                        className={`h-6 w-6 rounded-full border-2 ${
                          cfg.customization.underglow === ug.hex
                            ? 'border-white scale-110'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: ug.hex || '#1e293b' }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1 text-[10px] font-black tracking-widest text-slate-300">
                    GLASS TINT
                  </div>
                  <div className="flex gap-1">
                    {WINDOW_TINTS.map((wt) => (
                      <button
                        key={wt.id}
                        onClick={() => {
                          setCustomization(previewCar.id, { windowTint: wt.id });
                          engineRef.current?.syncPlayerCar(true);
                        }}
                        className={`rounded px-2 py-1 text-[9px] font-bold ${
                          cfg.customization.windowTint === wt.id
                            ? 'bg-white text-slate-950'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {wt.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
