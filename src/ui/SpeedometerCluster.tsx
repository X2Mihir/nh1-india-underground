import { Zap } from 'lucide-react';

interface SpeedometerClusterProps {
  speedKmh: number;
  rpm: number; // 0..1
  gear: number; // -1 = R, 1..9
  nitro: number; // 0..1
  nitroActive: boolean;
  drifting: boolean;
  offroad: boolean;
  lightsOn: boolean;
  heatLevel: number;
  maxSpeedDisplay?: number;
}

/**
 * Photorealistic Automotive Dual-Dial Analog + LCD Cockpit Gauge Cluster:
 * - Left dial: Analog Tachometer (0–9 x1000 RPM) with glowing redline & sweeping needle
 * - Right dial: Analog Speedometer (0–400 km/h) with illuminated tick marks & sweeping needle
 * - Center LCD: Digital Gear, km/h readout, NOS tank bar, and real dashboard warning icons
 */
export function SpeedometerCluster({
  speedKmh,
  rpm,
  gear,
  nitro,
  nitroActive,
  drifting,
  offroad,
  lightsOn,
  heatLevel,
  maxSpeedDisplay = 360,
}: SpeedometerClusterProps) {
  // Angle sweep: -135 deg (0) to +135 deg (max)
  const rpmDeg = -135 + Math.max(0, Math.min(1, rpm)) * 270;
  const spdNorm = Math.max(0, Math.min(1, speedKmh / maxSpeedDisplay));
  const spdDeg = -135 + spdNorm * 270;
  const inRedline = rpm > 0.82;

  const rpmTicks = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const spdTicks = [0, 40, 80, 120, 160, 200, 240, 280, 320, 360];

  const polar = (cx: number, cy: number, r: number, deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [cx + Math.cos(rad) * r, cy + Math.sin(rad) * r];
  };

  return (
    <div className="relative flex items-center gap-1 rounded-full border border-slate-500/40 bg-gradient-to-b from-[#131a28]/95 via-[#070a12]/96 to-[#04060b]/98 px-2 py-1 shadow-[0_6px_30px_rgba(0,0,0,0.85),inset_0_1px_1px_rgba(255,255,255,0.2)] backdrop-blur-md">
      {/* LEFT DIAL: TACHOMETER (RPM × 1000) */}
      <svg viewBox="0 0 110 110" className="h-[88px] w-[88px] sm:h-[98px] sm:w-[98px]">
        <defs>
          <radialGradient id="dialBg" cx="50%" cy="42%" r="60%">
            <stop offset="0%" stopColor="#1e293b" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#03050a" stopOpacity="1" />
          </radialGradient>
        </defs>
        <circle cx="55" cy="55" r="51" fill="url(#dialBg)" stroke="#475569" strokeWidth="2.2" />
        <circle cx="55" cy="55" r="47" fill="none" stroke="#94a3b8" strokeWidth="0.6" strokeOpacity="0.4" />
        {/* Redline Arc (7.5k–9k) */}
        <path
          d="M 88 26 A 42 42 0 0 1 85 84"
          fill="none"
          stroke="#ef4444"
          strokeWidth="3.5"
          strokeOpacity="0.88"
        />
        {rpmTicks.map((val) => {
          const deg = -135 + (val / 9) * 270;
          const [x1, y1] = polar(55, 55, 44, deg);
          const [x2, y2] = polar(55, 55, 36, deg);
          const [tx, ty] = polar(55, 55, 29, deg);
          const isRed = val >= 7;
          return (
            <g key={val}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isRed ? '#ef4444' : '#e2e8f0'}
                strokeWidth="2"
              />
              <text
                x={tx}
                y={ty + 3}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="800"
                fill={isRed ? '#f87171' : '#f1f5f9'}
              >
                {val}
              </text>
            </g>
          );
        })}
        <text x="55" y="79" textAnchor="middle" fontSize="6" fontWeight="700" fill="#94a3b8">
          RPM ×1000
        </text>
        {/* Sweeping Red Tachometer Needle */}
        <g transform={`rotate(${rpmDeg} 55 55)`}>
          <polygon points="53.4,57 56.6,57 55,14" fill={inRedline ? '#ff1f1f' : '#f97316'} />
        </g>
        <circle cx="55" cy="55" r="5.5" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
      </svg>

      {/* CENTER DIGITAL COCKPIT LCD */}
      <div className="flex w-[72px] flex-col items-center justify-center rounded-xl border border-cyan-500/25 bg-[#040914] px-1.5 py-1.5 text-center shadow-inner">
        {/* Warning indicator strip */}
        <div className="mb-0.5 flex items-center gap-1 text-[7px] font-black">
          <span className={lightsOn ? 'text-cyan-300' : 'text-slate-700'}>LOW</span>
          <span className={drifting ? 'text-amber-400' : 'text-slate-700'}>TC</span>
          <span className={offroad ? 'text-orange-400' : 'text-slate-700'}>4X4</span>
          <span className={heatLevel > 0 ? 'text-red-500 animate-pulse' : 'text-slate-700'}>POL</span>
        </div>
        <div
          className={`text-lg font-black leading-none tracking-tight ${
            inRedline ? 'text-red-400' : 'text-amber-400'
          }`}
        >
          {gear === -1 ? 'R' : gear}
        </div>
        <div className="mt-0.5 text-[7px] font-bold tracking-widest text-slate-400">GEAR</div>
        <div className="mt-1 font-mono text-sm font-black leading-none text-white">
          {String(speedKmh).padStart(3, '0')}
        </div>
        <div className="text-[7px] font-bold text-cyan-400">KM/H</div>
        {/* NOS Bar */}
        <div className="mt-1.5 flex w-full items-center gap-0.5">
          <Zap
            className={`h-2.5 w-2.5 shrink-0 ${
              nitroActive ? 'text-cyan-300 animate-pulse' : 'text-cyan-600'
            }`}
          />
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-75"
              style={{ width: `${Math.round(nitro * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* RIGHT DIAL: SPEEDOMETER (0–360 KM/H) */}
      <svg viewBox="0 0 110 110" className="h-[88px] w-[88px] sm:h-[98px] sm:w-[98px]">
        <circle cx="55" cy="55" r="51" fill="url(#dialBg)" stroke="#475569" strokeWidth="2.2" />
        <circle cx="55" cy="55" r="47" fill="none" stroke="#94a3b8" strokeWidth="0.6" strokeOpacity="0.4" />
        {spdTicks.map((val) => {
          const deg = -135 + (val / maxSpeedDisplay) * 270;
          const [x1, y1] = polar(55, 55, 44, deg);
          const [x2, y2] = polar(55, 55, 36.5, deg);
          const [tx, ty] = polar(55, 55, 28, deg);
          const isHigh = val >= 280;
          return (
            <g key={val}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isHigh ? '#38bdf8' : '#e2e8f0'}
                strokeWidth="1.8"
              />
              <text
                x={tx}
                y={ty + 2.5}
                textAnchor="middle"
                fontSize="6.4"
                fontWeight="800"
                fill={isHigh ? '#7dd3fc' : '#f1f5f9'}
              >
                {val}
              </text>
            </g>
          );
        })}
        <text x="55" y="79" textAnchor="middle" fontSize="6" fontWeight="700" fill="#94a3b8">
          KM/H
        </text>
        {/* Illuminated Speed Needle */}
        <g transform={`rotate(${spdDeg} 55 55)`}>
          <polygon points="53.4,57 56.6,57 55,14" fill="#00e5ff" />
        </g>
        <circle cx="55" cy="55" r="5.5" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
      </svg>
    </div>
  );
}
