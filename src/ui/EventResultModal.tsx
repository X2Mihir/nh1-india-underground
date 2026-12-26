import { Award, Flame, Play } from 'lucide-react';
import { formatCP } from '../data/upgrades';
import type { EventResult } from '../state/gameStore';

interface EventResultModalProps {
  result: EventResult;
  onContinue: () => void;
}

export function EventResultModal({ result, onContinue }: EventResultModalProps) {
  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-sm rounded-2xl border-amber-400/50 p-5 text-center shadow-2xl">
        <Award
          className={`mx-auto h-11 w-11 ${result.won ? 'text-amber-400' : 'text-slate-400'}`}
        />
        <h2 className="mt-2 text-2xl font-black italic text-white">{result.title}</h2>
        <div className="text-xs font-bold text-cyan-300">{result.subtitle}</div>

        <div className="mt-4 space-y-2 rounded-xl bg-slate-900/80 p-3 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-400">{result.metricLabel}</span>
            <span className="font-black text-white">{result.metricValue}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Event Reward</span>
            <span className="font-black text-amber-300">+{formatCP(result.rewardCP)}</span>
          </div>
          {result.bonusCP > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-400">Winner Bonus</span>
              <span className="font-black text-emerald-300">+{formatCP(result.bonusCP)}</span>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-white/10 pt-2">
            <span className="flex items-center gap-1 font-bold text-white">
              <Flame className="h-3.5 w-3.5 text-amber-400" /> Total Earned
            </span>
            <span className="text-sm font-black text-amber-400">
              {formatCP(result.rewardCP + result.bonusCP)}
            </span>
          </div>
        </div>

        <button
          onClick={onContinue}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-xs font-black tracking-wider text-slate-950 active:scale-95"
        >
          <Play className="h-4 w-4 fill-slate-950" />
          BACK TO NH-1
        </button>
      </div>
    </div>
  );
}
