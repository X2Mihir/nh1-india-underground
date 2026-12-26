import { useEffect, useRef } from 'react';
import {
  Camera,
  Car,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Flame,
  Home,
  MapPin,
  RotateCcw,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import { INDIAN_LOCATIONS, type WeatherId } from '../data/locations';
import { formatCP } from '../data/upgrades';
import type { GameEngine } from '../engine/GameEngine';
import { useGameStore, type LiveHUDData } from '../state/gameStore';

interface DrivingHUDProps {
  hud: LiveHUDData;
  engineRef: React.MutableRefObject<GameEngine | null>;
}

const WEATHER_CYCLE: ('auto' | WeatherId)[] = [
  'auto',
  'sunny',
  'sunset',
  'night',
  'monsoon',
  'fog',
  'snow',
  'dust',
];

export function DrivingHUD({ hud, engineRef }: DrivingHUDProps) {
  const { chettiPoints, settings, setScreen, updateSettings } = useGameStore();
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Draw rotating live GPS Minimap with all 14 Indian cities/states, cops, rivals & checkpoints
  useEffect(() => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = canvas.width;
    const half = size / 2;
    const scale = size / 1100;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Background radar circle
    ctx.fillStyle = 'rgba(7, 12, 24, 0.88)';
    ctx.fillRect(0, 0, size, size);

    // Grid rings
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    // Rotate relative to player heading so "up" is forward
    ctx.translate(half, half);
    ctx.rotate(hud.headingRad - Math.PI);

    // All 14 Indian cities/states markers
    for (const loc of INDIAN_LOCATIONS) {
      const rx = (loc.x - hud.playerX) * scale;
      const rz = (loc.z - hud.playerZ) * scale;
      if (Math.hypot(rx, rz) > half + 20) continue;
      ctx.fillStyle = loc.color;
      ctx.beginPath();
      ctx.arc(rx, rz, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active Checkpoint beacon
    if (hud.checkpoint) {
      const cx = (hud.checkpoint.x - hud.playerX) * scale;
      const cz = (hud.checkpoint.z - hud.playerZ) * scale;
      ctx.fillStyle = '#f5b301';
      ctx.beginPath();
      ctx.arc(cx, cz, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rivals (cyan)
    for (const r of hud.rivals) {
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc((r.x - hud.playerX) * scale, (r.z - hud.playerZ) * scale, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Police units (flashing red/blue)
    const flash = Math.floor(Date.now() / 160) % 2 === 0;
    for (const c of hud.cops) {
      ctx.fillStyle = flash ? '#ff3b30' : '#3b82f6';
      ctx.beginPath();
      ctx.arc((c.x - hud.playerX) * scale, (c.z - hud.playerZ) * scale, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Player arrow in center
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(half, half - 7);
    ctx.lineTo(half - 5, half + 6);
    ctx.lineTo(half + 5, half + 6);
    ctx.closePath();
    ctx.fill();
  }, [hud.playerX, hud.playerZ, hud.headingRad, hud.cops, hud.rivals, hud.checkpoint]);

  const cycleCamera = () => {
    const modes = ['chase', 'hood', 'cockpit', 'orbit'] as const;
    const next = modes[(modes.indexOf(settings.cameraMode) + 1) % modes.length];
    updateSettings({ cameraMode: next });
  };

  const cycleWeather = () => {
    const idx = WEATHER_CYCLE.indexOf(settings.weatherOverride);
    const next = WEATHER_CYCLE[(idx + 1) % WEATHER_CYCLE.length];
    engineRef.current?.setWeatherOverride(next);
  };

  const setInput = (patch: Partial<{ steer: number; throttle: number; brake: number; hb: boolean; nos: boolean }>) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (patch.steer !== undefined) eng.input.touchSteer = patch.steer;
    if (patch.throttle !== undefined) eng.input.touchThrottle = patch.throttle;
    if (patch.brake !== undefined) eng.input.touchBrake = patch.brake;
    if (patch.hb !== undefined) eng.input.touchHandbrake = patch.hb;
    if (patch.nos !== undefined) eng.input.touchNitro = patch.nos;
  };

  const speedPct = Math.min(100, Math.round(hud.rpm * 100));

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2.5 sm:p-4">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-2">
        {/* Minimap + Current Indian City/State Badge */}
        <div className="flex items-start gap-2.5">
          <div className="relative h-24 w-24 overflow-hidden rounded-full border-2 border-amber-400/70 shadow-[0_0_16px_rgba(0,0,0,0.6)] sm:h-28 sm:w-28">
            <canvas ref={mapCanvasRef} width={112} height={112} className="h-full w-full" />
            <div className="absolute bottom-1 left-0 right-0 text-center text-[8px] font-black tracking-widest text-amber-300">
              {hud.locationName.toUpperCase()}
            </div>
          </div>

          <div className="glass-panel rounded-xl px-3 py-1.5 shadow-lg">
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-amber-400" />
              <span className="text-xs font-black tracking-wider text-white">
                {hud.locationName.toUpperCase()}
              </span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-slate-200">
                {hud.stateName}
              </span>
            </div>
            <div className="mt-0.5 text-[9px] font-medium text-cyan-300">
              {hud.biomeName} · {hud.weather.toUpperCase()} · {hud.fps} FPS
            </div>
            {hud.activeEventTitle && (
              <div className="pointer-events-auto mt-1 flex items-center gap-2 border-t border-white/10 pt-1 text-[10px] font-extrabold text-amber-300">
                <span>{hud.activeEventTitle}</span>
                {hud.activeEventPosition && (
                  <span className="rounded bg-amber-500 px-1.5 text-slate-950">
                    P{hud.activeEventPosition}/{hud.activeEventTotal}
                  </span>
                )}
                <span className="text-white">{hud.activeEventProgress}</span>
                <button
                  onClick={() => engineRef.current?.exitEvent()}
                  className="rounded bg-rose-600/80 px-1.5 py-0.5 text-[9px] font-black text-white active:scale-95"
                >
                  EXIT
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Center Pursuit / Heat Banner & Toasts */}
        <div className="flex flex-col items-center gap-1.5">
          {hud.pursuitState !== 'patrol' && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 shadow-xl ${
                hud.pursuitState === 'cooldown'
                  ? 'border-emerald-400/70 bg-emerald-950/85'
                  : 'animate-pulse border-red-500/80 bg-red-950/85'
              }`}
            >
              <ShieldAlert className="h-4 w-4 text-white" />
              <div className="leading-tight">
                <div className="text-[11px] font-black tracking-widest text-white">
                  {hud.pursuitState === 'cooldown'
                    ? 'EVADING — COOLDOWN'
                    : `HEAT ${hud.heatLevel} PURSUIT`}
                  {hud.helicopterActive ? ' · CHOPPER!' : ''}
                </div>
                <div className="text-[10px] font-bold text-amber-300">
                  BOUNTY: {formatCP(hud.bountyCP)} × {hud.heatLevel}
                </div>
              </div>
              {hud.pursuitState === 'cooldown' && (
                <div className="h-2 w-14 overflow-hidden rounded-full bg-black/50">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${Math.round(hud.cooldownPct * 100)}%` }}
                  />
                </div>
              )}
              {hud.bustedPct > 0.05 && (
                <div className="h-2 w-14 overflow-hidden rounded-full bg-black/50">
                  <div
                    className="h-full bg-red-500"
                    style={{ width: `${Math.round(hud.bustedPct * 100)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {hud.spikeAlert && (
            <div className="rounded-lg bg-amber-500 px-3 py-1 text-[11px] font-black tracking-wider text-slate-950 shadow-lg">
              ⚠ SPIKE STRIP AHEAD!
            </div>
          )}

          {hud.drifting && hud.driftCombo > 60 && (
            <div className="rounded-lg border border-amber-400/60 bg-slate-950/80 px-3 py-0.5 text-xs font-black italic text-amber-300">
              DRIFT {hud.driftCombo.toLocaleString('en-IN')}
            </div>
          )}

          {hud.toastText && (
            <div
              className="rounded-full border border-white/15 bg-slate-950/85 px-4 py-1 text-xs font-extrabold tracking-wide shadow-lg"
              style={{ color: hud.toastColor }}
            >
              {hud.toastText}
            </div>
          )}
        </div>

        {/* Top-Right Quick Pills + Chetti Points */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="glass-panel flex items-center gap-1.5 rounded-xl border-amber-400/40 px-3 py-1.5">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-xs font-black text-amber-300">{formatCP(chettiPoints)}</span>
          </div>
          <div className="flex flex-nowrap justify-end gap-1">
            <button
              onClick={cycleWeather}
              className="glass-panel flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-cyan-200 active:scale-95"
              title="Change Weather"
            >
              <CloudRain className="h-3 w-3" />
              {settings.weatherOverride === 'auto' ? 'AUTO' : settings.weatherOverride.toUpperCase()}
            </button>
            <button
              onClick={cycleCamera}
              className="glass-panel flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-white active:scale-95"
              title="Cycle Camera"
            >
              <Camera className="h-3 w-3" />
              {settings.cameraMode.toUpperCase()}
            </button>
            <button
              onClick={() => engineRef.current?.triggerQuickPursuit()}
              className="glass-panel flex items-center gap-1 rounded-lg border-red-500/40 px-2 py-1 text-[10px] font-bold text-red-300 active:scale-95"
              title="Trigger Police Chase"
            >
              <ShieldAlert className="h-3 w-3" />
              COPS
            </button>
            <button
              onClick={() => engineRef.current?.resetCarOnRoad()}
              className="glass-panel rounded-lg p-1.5 text-white active:scale-95"
              title="Reset on Road"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
            <button
              onClick={() => setScreen('map')}
              className="glass-panel rounded-lg p-1.5 text-cyan-300 active:scale-95"
              title="India Map"
            >
              <MapPin className="h-3 w-3" />
            </button>
            <button
              onClick={() => setScreen('garage')}
              className="glass-panel rounded-lg p-1.5 text-amber-300 active:scale-95"
              title="Garage"
            >
              <Car className="h-3 w-3" />
            </button>
            <button
              onClick={() => setScreen('title')}
              className="glass-panel rounded-lg p-1.5 text-slate-200 active:scale-95"
              title="Home"
            >
              <Home className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM BAR: Touch Controls + Speedometer / Tachometer */}
      <div className="flex items-end justify-between gap-3">
        {/* Left Steering Touch Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          {settings.controlScheme === 'buttons' && (
            <>
              <button
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setInput({ steer: -1 });
                }}
                onPointerUp={() => setInput({ steer: 0 })}
                onPointerCancel={() => setInput({ steer: 0 })}
                className="glass-panel flex h-16 w-16 items-center justify-center rounded-2xl text-white active:bg-amber-400/30 sm:h-18 sm:w-18"
                aria-label="Steer Left"
              >
                <ChevronLeft className="h-8 w-8" />
              </button>
              <button
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setInput({ steer: 1 });
                }}
                onPointerUp={() => setInput({ steer: 0 })}
                onPointerCancel={() => setInput({ steer: 0 })}
                className="glass-panel flex h-16 w-16 items-center justify-center rounded-2xl text-white active:bg-amber-400/30 sm:h-18 sm:w-18"
                aria-label="Steer Right"
              >
                <ChevronRight className="h-8 w-8" />
              </button>
            </>
          )}
          {settings.controlScheme === 'wheel' && (
            <div
              onPointerMove={(e) => {
                if (e.buttons === 0) return;
                const r = e.currentTarget.getBoundingClientRect();
                const norm = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2));
                setInput({ steer: Math.max(-1, Math.min(1, norm * 1.25)) });
              }}
              onPointerUp={() => setInput({ steer: 0 })}
              onPointerLeave={() => setInput({ steer: 0 })}
              className="glass-panel flex h-24 w-24 touch-none items-center justify-center rounded-full border-2 border-amber-400/50 text-[10px] font-black text-amber-300"
            >
              STEER
            </div>
          )}
          {settings.controlScheme === 'gyro' && (
            <div className="glass-panel rounded-xl px-3 py-2 text-[10px] font-bold text-cyan-300">
              TILT GYRO ACTIVE
            </div>
          )}
        </div>

        {/* Center-Right Digital Speedo + RPM + NOS Gauge */}
        <div className="glass-panel flex min-w-[160px] flex-col items-end rounded-2xl px-4 py-2 shadow-xl">
          <div className="flex w-full items-baseline justify-between gap-3">
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-xs font-black text-amber-300">
              {hud.gear === -1 ? 'R' : `G${hud.gear}`}
            </span>
            <div className="text-right leading-none">
              <span className="text-3xl font-black italic tracking-tight text-white sm:text-4xl">
                {hud.speedKmh}
              </span>
              <span className="ml-1 text-[10px] font-bold text-slate-300">KM/H</span>
            </div>
          </div>
          {/* RPM Bar */}
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full transition-all duration-75"
              style={{
                width: `${speedPct}%`,
                background:
                  speedPct > 84
                    ? '#ef4444'
                    : speedPct > 60
                      ? '#f5b301'
                      : '#22d3ee',
              }}
            />
          </div>
          {/* NOS Bar */}
          <div className="mt-1 flex w-full items-center gap-1.5">
            <Zap className="h-3 w-3 text-cyan-400" />
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-blue-500"
                style={{ width: `${Math.round(hud.nitro * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right Pedals (NOS / DRIFT / BRAKE / GAS) */}
        <div className="pointer-events-auto flex items-end gap-1.5">
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setInput({ nos: true });
            }}
            onPointerUp={() => setInput({ nos: false })}
            onPointerCancel={() => setInput({ nos: false })}
            className="flex h-12 w-12 flex-col items-center justify-center rounded-xl border border-cyan-400/70 bg-cyan-500/20 text-[9px] font-black text-cyan-200 active:bg-cyan-400/50"
          >
            <Zap className="h-4 w-4" />
            NOS
          </button>
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setInput({ hb: true });
            }}
            onPointerUp={() => setInput({ hb: false })}
            onPointerCancel={() => setInput({ hb: false })}
            className="flex h-12 w-12 flex-col items-center justify-center rounded-xl border border-amber-400/60 bg-amber-500/20 text-[9px] font-black text-amber-200 active:bg-amber-400/50"
          >
            DRIFT
          </button>
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setInput({ brake: 1 });
            }}
            onPointerUp={() => setInput({ brake: 0 })}
            onPointerCancel={() => setInput({ brake: 0 })}
            className="flex h-14 w-14 flex-col items-center justify-center rounded-xl border border-rose-500/70 bg-rose-600/25 text-[10px] font-black text-rose-200 active:bg-rose-500/60"
          >
            BRK
          </button>
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setInput({ throttle: 1 });
            }}
            onPointerUp={() => setInput({ throttle: 0 })}
            onPointerCancel={() => setInput({ throttle: 0 })}
            className="flex h-16 w-16 flex-col items-center justify-center rounded-xl border border-emerald-400/80 bg-emerald-500/30 text-xs font-black text-emerald-100 shadow-[0_0_16px_rgba(16,185,129,0.3)] active:bg-emerald-400/60"
          >
            GAS
          </button>
        </div>
      </div>
    </div>
  );
}
