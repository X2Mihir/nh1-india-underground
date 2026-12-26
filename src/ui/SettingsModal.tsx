import { RotateCcw, Sparkles, X } from 'lucide-react';
import type { WeatherId } from '../data/locations';
import type { GameEngine } from '../engine/GameEngine';
import { useGameStore, type ControlScheme, type GraphicsQuality } from '../state/gameStore';

interface SettingsModalProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
  onClose: () => void;
}

export function SettingsModal({ engineRef, onClose }: SettingsModalProps) {
  const { settings, updateSettings, resetSave } = useGameStore();

  const applyQuality = (q: GraphicsQuality) => {
    updateSettings({ graphicsQuality: q });
    engineRef.current?.applyQualityPreset(q);
  };

  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="glass-panel max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
          <div>
            <div className="text-[10px] font-bold tracking-[0.2em] text-amber-400">
              KM DEVELOPERS
            </div>
            <h2 className="text-lg font-black italic text-white">SETTINGS & GRAPHICS</h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          {/* Graphics Quality */}
          <div>
            <div className="mb-1 text-[10px] font-black tracking-widest text-slate-300">
              MOBILE GRAPHICS PRESET
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => applyQuality(q)}
                  className={`rounded-lg py-2 text-[10px] font-black uppercase ${
                    settings.graphicsQuality === q
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Control Scheme */}
          <div>
            <div className="mb-1 text-[10px] font-black tracking-widest text-slate-300">
              STEERING CONTROL SCHEME
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['buttons', 'wheel', 'gyro'] as ControlScheme[]).map((c) => (
                <button
                  key={c}
                  onClick={() => updateSettings({ controlScheme: c })}
                  className={`rounded-lg py-2 text-[10px] font-black uppercase ${
                    settings.controlScheme === c
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  {c === 'buttons' ? 'Touch Arrows' : c === 'wheel' ? 'Virtual Wheel' : 'Tilt Gyro'}
                </button>
              ))}
            </div>
          </div>

          {/* Weather override */}
          <div>
            <div className="mb-1 text-[10px] font-black tracking-widest text-slate-300">
              WEATHER OVERRIDE
            </div>
            <div className="flex flex-wrap gap-1">
              {(['auto', 'sunny', 'sunset', 'night', 'monsoon', 'fog', 'snow', 'dust'] as ('auto' | WeatherId)[]).map(
                (w) => (
                  <button
                    key={w}
                    onClick={() => engineRef.current?.setWeatherOverride(w)}
                    className={`rounded-md px-2.5 py-1 text-[10px] font-black uppercase ${
                      settings.weatherOverride === w
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {w}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Toggles */}
          <div className="flex gap-2">
            <button
              onClick={() => updateSettings({ autoAccelerate: !settings.autoAccelerate })}
              className={`flex-1 rounded-lg py-2 text-[10px] font-black ${
                settings.autoAccelerate
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              AUTO-ACCELERATE: {settings.autoAccelerate ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => updateSettings({ hapticsEnabled: !settings.hapticsEnabled })}
              className={`flex-1 rounded-lg py-2 text-[10px] font-black ${
                settings.hapticsEnabled
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              HAPTICS: {settings.hapticsEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Audio sliders */}
          <div className="space-y-1.5 rounded-xl bg-slate-900/70 p-2.5">
            {[
              ['Master Volume', 'masterVolume'],
              ['Engine Synth', 'engineVolume'],
              ['Sirens / Weather / SFX', 'sfxVolume'],
            ].map(([label, key]) => (
              <div key={key} className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-bold text-slate-300">{label}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings[key as 'masterVolume']}
                  onChange={(e) =>
                    updateSettings({ [key]: Number(e.target.value) } as Partial<typeof settings>)
                  }
                  className="w-36 accent-amber-400"
                />
              </div>
            ))}
          </div>

          {/* Colab GPU Asset Enhancement note */}
          <div className="flex items-start gap-2 rounded-xl border border-cyan-500/30 bg-cyan-950/35 p-2.5 text-[10px] text-cyan-100">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
            <div>
              <span className="font-black text-cyan-300">Google Colab GPU Asset Drop-In:</span> Run
              <code className="mx-1 rounded bg-black/40 px-1">colab/NH1_Colab_3D_Asset_Pipeline.ipynb</code>
              and drop exported <code className="rounded bg-black/40 px-1">.glb</code> cars into{' '}
              <code className="rounded bg-black/40 px-1">public/models/cars/</code> — the game loads
              them automatically!
            </div>
          </div>

          <button
            onClick={() => {
              resetSave();
              engineRef.current?.syncPlayerCar(true);
              engineRef.current?.teleportToCity('delhi');
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/40 bg-red-950/40 py-2 text-[10px] font-black text-red-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            RESET CAREER SAVE (5,000 CP + SWYFT RS)
          </button>
        </div>
      </div>
    </div>
  );
}
