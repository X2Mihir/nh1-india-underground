import { useState } from 'react';
import { CheckCircle2, Crown, Flag, MapPin, Navigation, ShieldAlert, X, Zap } from 'lucide-react';
import { GAME_EVENTS, type EventType, type GameEvent } from '../data/events';
import { INDIAN_LOCATIONS } from '../data/locations';
import { formatCP } from '../data/upgrades';
import type { GameEngine } from '../engine/GameEngine';
import { useGameStore } from '../state/gameStore';

interface WorldMapModalProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
  onClose: () => void;
}

const EVENT_COLORS: Record<EventType, string> = {
  race: 'text-cyan-300 border-cyan-400/40',
  drift: 'text-amber-300 border-amber-400/40',
  speedtrap: 'text-emerald-300 border-emerald-400/40',
  pursuit: 'text-red-300 border-red-400/40',
  boss: 'text-fuchsia-300 border-fuchsia-400/50',
};

export function WorldMapModal({ engineRef, onClose }: WorldMapModalProps) {
  const { completedEvents, defeatedBosses, setScreen } = useGameStore();
  const [selectedLocId, setSelectedLocId] = useState<string>('delhi');
  const [filterType, setFilterType] = useState<'all' | EventType>('all');

  const selectedLoc =
    INDIAN_LOCATIONS.find((l) => l.id === selectedLocId) ?? INDIAN_LOCATIONS[0];

  const events = GAME_EVENTS.filter((e) => {
    if (filterType !== 'all' && e.type !== filterType) return false;
    return true;
  });

  const fastTravel = (cityId: string) => {
    engineRef.current?.teleportToCity(cityId);
    setScreen('drive');
  };

  const launchEvent = (ev: GameEvent) => {
    engineRef.current?.startEvent(ev);
  };

  return (
    <div className="pointer-events-auto absolute inset-0 flex flex-col bg-[#060913]/92 p-3 backdrop-blur-md sm:p-5">
      {/* Header */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-bold tracking-[0.2em] text-cyan-400">
            SEAMLESS OPEN WORLD · 14 INDIAN STATES & CITIES
          </div>
          <h2 className="text-lg font-black italic text-white">
            INDIA UNDERGROUND GPS & CAREER ({completedEvents.length}/{GAME_EVENTS.length})
          </h2>
        </div>
        <button
          onClick={onClose}
          className="glass-panel flex h-9 w-9 items-center justify-center rounded-xl text-white active:scale-95"
          aria-label="Close Map"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Split View: Interactive Stylized India Map + Events / Bosses */}
      <div className="flex flex-1 gap-3 overflow-hidden">
        {/* Stylized Interactive Map of India with all 14 Requested Cities/States */}
        <div className="glass-panel relative hidden flex-1 overflow-hidden rounded-2xl p-3 sm:flex">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(14,165,233,0.14),rgba(7,12,24,0.92)_72%)]" />
          {/* Subtle connecting highway lines */}
          <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full opacity-35">
            <polyline
              points="46,11 29,14 30,34 48,42 56,36 54,24 80,27 79,50 81,68 66,86 33,74 21,85"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="0.6"
              strokeDasharray="1.5 1"
            />
            <polyline
              points="48,42 40,49 22,53 33,74 66,86"
              fill="none"
              stroke="#f5b301"
              strokeWidth="0.6"
            />
          </svg>

          {INDIAN_LOCATIONS.map((loc) => {
            const isSel = loc.id === selectedLocId;
            return (
              <button
                key={loc.id}
                onClick={() => setSelectedLocId(loc.id)}
                style={{ left: `${loc.mapX}%`, top: `${loc.mapY}%` }}
                className="group absolute -translate-x-1/2 -translate-y-1/2 text-center"
              >
                <span
                  className={`block h-3.5 w-3.5 rounded-full border-2 transition ${
                    isSel
                      ? 'scale-125 border-white shadow-[0_0_16px_rgba(245,179,1,0.9)]'
                      : 'border-slate-900 group-hover:scale-110'
                  }`}
                  style={{ backgroundColor: loc.color }}
                />
                <span
                  className={`mt-0.5 block whitespace-nowrap rounded px-1 text-[9px] font-black tracking-wide ${
                    isSel ? 'bg-amber-400 text-slate-950' : 'bg-slate-950/80 text-white'
                  }`}
                >
                  {loc.name}
                </span>
              </button>
            );
          })}

          {/* Selected City Fast Travel Card */}
          <div className="glass-panel absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 rounded-xl border-amber-400/40 px-3 py-2">
            <div>
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-xs font-black text-white">
                  {selectedLoc.name} ({selectedLoc.state})
                </span>
              </div>
              <div className="text-[10px] text-slate-300">
                {selectedLoc.tagline} · {selectedLoc.landmark}
              </div>
            </div>
            <button
              onClick={() => fastTravel(selectedLoc.id)}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 text-[11px] font-black text-slate-950 active:scale-95"
            >
              <Navigation className="h-3.5 w-3.5" />
              FAST TRAVEL
            </button>
          </div>
        </div>

        {/* Right Event & Boss List + Mobile City Pills */}
        <div className="glass-panel flex w-full flex-col overflow-hidden rounded-2xl p-2.5 sm:max-w-md">
          {/* Quick 14-city fast-travel strip */}
          <div className="no-scrollbar mb-2 flex gap-1 overflow-x-auto pb-1">
            {INDIAN_LOCATIONS.map((loc) => (
              <button
                key={loc.id}
                onClick={() => fastTravel(loc.id)}
                className="shrink-0 rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[9px] font-black text-cyan-200 active:scale-95"
              >
                {loc.name}
              </button>
            ))}
          </div>

          {/* Filter pills */}
          <div className="mb-2 flex gap-1">
            {(['all', 'boss', 'race', 'drift', 'speedtrap', 'pursuit'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`rounded-md px-2 py-1 text-[9px] font-black uppercase ${
                  filterType === t ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="no-scrollbar flex-1 space-y-1.5 overflow-y-auto pr-0.5">
            {events.map((ev) => {
              const done = completedEvents.includes(ev.id) || defeatedBosses.includes(ev.id);
              return (
                <button
                  key={ev.id}
                  onClick={() => launchEvent(ev)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-slate-900/75 p-2 text-left transition active:scale-[0.98] ${EVENT_COLORS[ev.type]}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {ev.type === 'boss' ? (
                        <Crown className="h-3.5 w-3.5 shrink-0 text-fuchsia-400" />
                      ) : ev.type === 'pursuit' ? (
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-red-400" />
                      ) : ev.type === 'speedtrap' ? (
                        <Zap className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      ) : (
                        <Flag className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate text-[11px] font-black text-white">{ev.title}</span>
                      {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
                    </div>
                    <div className="mt-0.5 truncate text-[9px] text-slate-400">
                      {ev.locationId.toUpperCase()} → {ev.targetLocationId.toUpperCase()} · T
                      {ev.recommendedTier} · {ev.weather.toUpperCase()}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[10px] font-black text-amber-300">
                      +{formatCP(ev.rewardCP)}
                    </div>
                    <div className="text-[8px] font-bold text-slate-400">LAUNCH</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
