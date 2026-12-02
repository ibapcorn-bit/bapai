import React, { useMemo } from 'react';
import { Brain3DMode, ContextModule } from '../types';

interface SecondBrainTelemetryProps {
  mode: Brain3DMode;
  tick: number;
  isStreaming: boolean;
  estTokens: number;
  lastLatency: number | null;
  costStr: string;
  modelId: string;
  contextModules: ContextModule[];
  onToggleContextModule: (id: string) => void;
  lightTheme?: boolean;
}

function RulesBar({
  modules,
  onToggle,
  accentColor,
  lightTheme,
}: {
  modules: ContextModule[];
  onToggle: (id: string) => void;
  accentColor: string;
  lightTheme: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {modules.map((mod) => (
        <button
          key={mod.id}
          type="button"
          onClick={() => onToggle(mod.id)}
          className={`px-1.5 py-0.5 border font-mono text-[9px] transition-colors cursor-pointer whitespace-nowrap ${
            mod.enabled
              ? lightTheme
                ? 'bg-zinc-900/10 text-zinc-950 font-semibold'
                : 'bg-white/[0.08] text-white font-semibold'
              : lightTheme
                ? 'border-zinc-300 text-zinc-500 hover:text-zinc-900'
                : 'border-white/10 text-slate-500 hover:text-slate-200'
          }`}
          style={mod.enabled ? { borderColor: `${accentColor}88`, color: accentColor } : undefined}
        >
          {mod.filename}
        </button>
      ))}
    </div>
  );
}

function CodeRulesStepper({
  title,
  accentColor,
  tick,
  modelId,
  modules,
  onToggle,
  mono = false,
  lightTheme = false,
}: {
  title: string;
  accentColor: string;
  tick: number;
  modelId: string;
  modules: ContextModule[];
  onToggle: (id: string) => void;
  mono?: boolean;
  lightTheme?: boolean;
}) {
  const activeRuleNames = modules.filter((m) => m.enabled).map((m) => m.filename);
  const lines = [
    { kw: 'from', body: 'swarm import route, verify, gate', c: mono ? '#E2E8F0' : '#EC4899' },
    { kw: 'const', body: `lane = select("${modelId}")`, c: mono ? '#CBD5E1' : '#22D3EE' },
    {
      kw: 'const',
      body: `rules = [${activeRuleNames.slice(0, 2).join(', ') || 'base'}]`,
      c: mono ? '#94A3B8' : '#10B981',
    },
    { kw: 'fit =', body: 'await score_head.eval(context)', c: mono ? '#E2E8F0' : '#F59E0B' },
    { kw: 'await', body: 'vector_db.recall(top_k=8)', c: mono ? '#94A3B8' : '#A855F7' },
    { kw: 'return', body: "run('dispatch', step, ctr)", c: mono ? '#FFFFFF' : accentColor },
  ];

  const activeLine = tick % lines.length;

  return (
    <div className="flex flex-col justify-between h-full font-mono text-[10px] overflow-hidden gap-2">
      <div className="space-y-0.5 min-w-0">
        <div
          className={`flex items-center justify-between text-[9px] border-b pb-1 mb-1 ${
            lightTheme ? 'border-zinc-300 text-zinc-600' : 'border-white/[0.08] text-slate-500'
          }`}
        >
          <span className="font-semibold truncate" style={{ color: mono && lightTheme ? '#09090b' : accentColor }}>
            {title}
          </span>
          <span
            className="tabular-nums shrink-0"
            style={{ color: mono ? (lightTheme ? '#09090b' : '#E2E8F0') : '#10B981' }}
          >
            LN {activeLine + 1} · ACTIVE
          </span>
        </div>
        {lines.map((line, idx) => {
          const isCurrent = activeLine === idx;
          return (
            <div
              key={idx}
              className={`flex items-center gap-2 px-1.5 py-[2px] whitespace-nowrap truncate ${
                isCurrent
                  ? lightTheme
                    ? 'text-zinc-950 font-semibold'
                    : 'text-white'
                  : lightTheme
                    ? 'text-zinc-600'
                    : 'text-slate-400'
              }`}
              style={
                isCurrent
                  ? {
                      backgroundColor: mono
                        ? lightTheme
                          ? 'rgba(24,24,27,0.12)'
                          : 'rgba(255,255,255,0.14)'
                        : `${accentColor}22`,
                    }
                  : undefined
              }
            >
              <span className="text-slate-500 tabular-nums w-3 shrink-0">{idx + 1}</span>
              <span
                style={{ color: mono && lightTheme ? '#09090b' : line.c }}
                className="font-semibold shrink-0"
              >
                {line.kw}
              </span>
              <span className="truncate">{line.body}</span>
            </div>
          );
        })}
      </div>

      <div
        className={`pt-1.5 border-t flex items-center justify-between gap-2 text-[9px] ${
          lightTheme ? 'border-zinc-300' : 'border-white/[0.08]'
        }`}
      >
        <span className="text-slate-500 shrink-0">RULES:</span>
        <RulesBar
          modules={modules}
          onToggle={onToggle}
          accentColor={mono && lightTheme ? '#09090b' : accentColor}
          lightTheme={lightTheme}
        />
      </div>
    </div>
  );
}

export function SecondBrainTelemetryDeck({
  mode,
  tick,
  isStreaming,
  estTokens,
  lastLatency,
  costStr,
  modelId,
  contextModules,
  onToggleContextModule,
  lightTheme = false,
}: SecondBrainTelemetryProps) {
  const passRate = isStreaming ? 0.96 : 0.91 + (tick % 7) * 0.01;
  const medianLatency = lastLatency ?? 248 + (tick % 14);
  const borderCls = lightTheme ? 'border-zinc-300' : 'border-[#161b26]';
  const surfaceCls = lightTheme ? 'bg-[#f4f5f7] text-zinc-900' : 'bg-[#04060b] text-[#cfd8e3]';
  const mutedCls = lightTheme ? 'text-zinc-500' : 'text-slate-400';

  const matrix49 = useMemo(
    () =>
      Array.from({ length: 49 }, (_, idx) =>
        Math.max(0.22, Math.min(1, 0.35 + Math.abs(Math.sin(tick * 0.4 + idx * 0.72)) * 0.65))
      ),
    [tick]
  );

  if (mode === 'vortex') {
    const colors = ['#EC4899', '#F472B6', '#C084FC', '#E879F9', '#FFFFFF'];
    const dropPts = Array.from({ length: 18 }, (_, i) => {
      const x = i * 10.5;
      const y = 24 - Math.exp(-i * 0.14) * 18 - Math.sin(i + tick * 0.4) * 2.2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');

    return (
      <div className={`flex flex-col h-full min-h-0 overflow-y-auto font-mono ${surfaceCls}`}>
        <div className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 border-b ${borderCls}`}>
          <div className={`xl:col-span-5 p-3 border-b sm:border-b-0 sm:border-r ${borderCls} flex flex-col justify-between gap-2`}>
            <div className={`flex items-center justify-between text-[9.5px] pb-1 border-b ${borderCls}`}>
              <span className={mutedCls}>EVIDENCE MATRIX</span>
              <span className="text-pink-400 tabular-nums">49/49</span>
            </div>
            <div className="grid grid-cols-7 gap-[2px]">
              {matrix49.map((op, idx) => (
                <div
                  key={idx}
                  className="h-3.5 transition-opacity duration-300"
                  style={{
                    backgroundColor: colors[(idx + Math.floor(tick / 2)) % colors.length],
                    opacity: op,
                  }}
                />
              ))}
            </div>
          </div>

          <div className={`xl:col-span-4 p-3 border-b sm:border-b-0 xl:border-r ${borderCls} flex flex-col justify-between gap-2`}>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[9.5px]">
                <span className={mutedCls}>DROPOFFS</span>
                <span className="text-cyan-400 tabular-nums">-0.0{(tick % 5) + 2}</span>
              </div>
              <svg viewBox="0 0 180 28" className="w-full h-7 overflow-visible">
                <polygon points={`0,28 ${dropPts} 180,28`} fill="#22D3EE" fillOpacity={0.18} />
                <polyline fill="none" stroke="#22D3EE" strokeWidth="1.2" points={dropPts} />
              </svg>
            </div>
            <div className={`space-y-1 pt-2 border-t ${borderCls}`}>
              <div className="flex items-center justify-between text-[9.5px]">
                <span className={mutedCls}>RISK GAUGE</span>
                <span className="text-emerald-400">LOW</span>
              </div>
              <div className="flex items-center justify-between">
                <svg viewBox="0 0 110 58" className="w-24 h-12 overflow-visible">
                  <path
                    d="M 10 52 A 44 44 0 0 1 100 52"
                    fill="none"
                    stroke={lightTheme ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.14)'}
                    strokeWidth="5"
                  />
                  <path
                    d="M 10 52 A 44 44 0 0 1 88 26"
                    fill="none"
                    stroke="#F472B6"
                    strokeWidth="5"
                  />
                  <circle cx="55" cy="52" r="2.5" fill={lightTheme ? '#09090b' : '#FFFFFF'} />
                </svg>
                <span className="text-base font-bold tabular-nums">{Math.round(passRate * 100)}%</span>
              </div>
            </div>
          </div>

          <div className={`sm:col-span-2 xl:col-span-3 p-3 flex flex-col justify-between`}>
            <div className="space-y-1.5 text-[9.5px]">
              <div className="flex items-center justify-between">
                <span className={mutedCls}>SPARSITY</span>
                <span className="font-bold tabular-nums">0.16{(tick % 8) + 1}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className={mutedCls}>GATE PASS</span>
                <span className="font-bold tabular-nums">
                  {Math.round(passRate * 100)}.{(tick * 3) % 10}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className={mutedCls}>LATENCY</span>
                <span className="font-bold tabular-nums text-cyan-400">{medianLatency} ms</span>
              </div>
              <div className="flex items-center justify-between">
                <span className={mutedCls}>OUTPUT</span>
                <span className="font-bold tabular-nums text-rose-400">${costStr}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-3 flex-1 min-h-0">
          <CodeRulesStepper
            title="from jev import score_head, eval, gate"
            accentColor="#EC4899"
            tick={tick}
            modelId={modelId}
            modules={contextModules}
            onToggle={onToggleContextModule}
            lightTheme={lightTheme}
          />
        </div>
      </div>
    );
  }

  if (mode === 'terrain') {
    return (
      <div className={`flex flex-col h-full min-h-0 overflow-y-auto font-mono ${surfaceCls}`}>
        <div className={`grid grid-cols-1 sm:grid-cols-2 border-b ${borderCls}`}>
          <div className={`p-3 border-b sm:border-b-0 sm:border-r ${borderCls} space-y-2`}>
            <div className="flex items-center justify-between text-[9.5px]">
              <span className={mutedCls}>CONVERGENCE TRACE</span>
              <span className="font-bold tabular-nums">0.85</span>
            </div>
            <svg
              viewBox="0 0 240 74"
              className={`w-full h-20 border ${borderCls} ${lightTheme ? 'bg-white' : 'bg-black/70'}`}
            >
              <line x1="0" y1="20" x2="240" y2="20" stroke="rgba(148,163,184,0.16)" />
              <line x1="0" y1="40" x2="240" y2="40" stroke="rgba(148,163,184,0.16)" />
              <line x1="0" y1="60" x2="240" y2="60" stroke="rgba(148,163,184,0.16)" />
              {[0, 1, 2, 3].map((idx) => (
                <polyline
                  key={idx}
                  fill="none"
                  stroke={
                    idx === 0
                      ? lightTheme
                        ? '#09090b'
                        : '#FFFFFF'
                      : lightTheme
                        ? 'rgba(9,9,11,0.4)'
                        : 'rgba(255,255,255,0.45)'
                  }
                  strokeWidth={idx === 0 ? '1.4' : '1'}
                  points={Array.from(
                    { length: 25 },
                    (_, i) =>
                      `${i * 10},${(
                        66 -
                        Math.pow(i / 24, 0.72) * (48 - idx * 8) -
                        Math.sin(i * 0.6 + tick * 0.3 + idx) * 3
                      ).toFixed(1)}`
                  ).join(' ')}
                />
              ))}
            </svg>
            <div className="text-[9px] text-slate-500">CORPUS BARCODE</div>
            <div className={`h-5 flex items-center gap-[2px] border px-1 ${borderCls}`}>
              {Array.from({ length: 36 }, (_, i) => (
                <div
                  key={i}
                  className={`flex-1 ${lightTheme ? 'bg-zinc-900' : 'bg-white'}`}
                  style={{
                    height: `${30 + ((i * 19 + tick * 5) % 68)}%`,
                    opacity: i % 5 === 0 ? 0.95 : 0.35,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="p-3 flex flex-col justify-between gap-2">
            <div>
              <div className="flex items-center justify-between text-[9.5px] mb-1">
                <span className={mutedCls}>LATENCY DIST</span>
                <span className="text-cyan-400 tabular-nums">{medianLatency}ms</span>
              </div>
              <div className={`h-11 flex items-end gap-[2px] border-b pb-1 ${borderCls}`}>
                {Array.from({ length: 24 }, (_, i) => {
                  const gauss = Math.exp(-Math.pow((i - 11.5) / 5.5, 2));
                  const wave = 0.8 + 0.2 * Math.sin(tick * 0.3 + i * 0.5);
                  const hi = i >= 9 && i <= 14;
                  return (
                    <div
                      key={i}
                      className="flex-1"
                      style={{
                        height: `${Math.round(Math.max(12, gauss * wave * 96))}%`,
                        backgroundColor: hi
                          ? '#22D3EE'
                          : lightTheme
                            ? 'rgba(24,24,27,0.75)'
                            : 'rgba(255,255,255,0.82)',
                      }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[9px]">
                <span className={mutedCls}>CLASSES / BLOCKS</span>
                <span className="text-pink-400 tabular-nums">12/12</span>
              </div>
              {[
                [44, 32, 24],
                [28, 48, 24],
              ].map((row, rIdx) => (
                <div key={rIdx} className="h-2 flex gap-[2px]">
                  <div
                    style={{ width: `${row[0]}%` }}
                    className={lightTheme ? 'bg-zinc-900' : 'bg-white/90'}
                  />
                  <div style={{ width: `${row[1]}%` }} className="bg-cyan-400/85" />
                  <div style={{ width: `${row[2]}%` }} className="bg-pink-500/85" />
                </div>
              ))}
            </div>

            <div className={`flex items-baseline justify-between pt-1.5 border-t ${borderCls}`}>
              <span className="text-[9.5px] text-slate-500">TOKENS OUT</span>
              <span className="text-xl font-bold tabular-nums">{estTokens}</span>
            </div>
          </div>
        </div>

        <div className="p-3 flex-1 min-h-0">
          <CodeRulesStepper
            title="+ PREDICTORS - 1663"
            accentColor="#FFFFFF"
            tick={tick}
            modelId={modelId}
            modules={contextModules}
            onToggle={onToggleContextModule}
            mono
            lightTheme={lightTheme}
          />
        </div>
      </div>
    );
  }

  if (mode === 'brain') {
    const syncPct = 78 + (tick % 6);
    return (
      <div
        className={`flex flex-col h-full min-h-0 overflow-y-auto font-mono ${
          lightTheme ? 'bg-[#f4f5f7] text-zinc-900' : 'bg-[#050301] text-amber-100'
        }`}
      >
        <div className={`grid grid-cols-1 sm:grid-cols-2 border-b ${borderCls}`}>
          <div className={`p-3 border-b sm:border-b-0 sm:border-r ${borderCls} flex flex-col justify-between gap-2`}>
            <div>
              <div className="text-[9px] text-amber-500/90 mb-0.5">01 SESSION COST</div>
              <div className="text-2xl font-bold text-amber-400 tabular-nums">${costStr}</div>
              <div className="mt-1.5 h-1.5 flex gap-[2px]">
                <div className="w-[46%] bg-amber-400" />
                <div className="w-[30%] bg-rose-400" />
                <div className="w-[24%] bg-cyan-400" />
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[9px] text-amber-500/90">CLAUDE.MD // MAP</div>
              <RulesBar
                modules={contextModules}
                onToggle={onToggleContextModule}
                accentColor="#F59E0B"
                lightTheme={lightTheme}
              />
            </div>
          </div>

          <div className="p-3 flex flex-col justify-between gap-2 text-[9.5px]">
            <div className="space-y-1">
              <div className="text-[9px] text-amber-500/90 mb-1">02 LOAD QUEUE</div>
              {['CLAUDE.md', 'memory.md', 'skills/weekly', 'decisions.md'].map((f, idx) => (
                <div key={f} className="flex items-center justify-between">
                  <span className="truncate">{f}</span>
                  <span className="text-amber-400 tabular-nums">{12 + idx * 4}k</span>
                </div>
              ))}
            </div>
            <div className="text-[9px] text-amber-500/85 tabular-nums pt-1 border-t border-amber-500/20">
              MEMORY DIFF · +{42 + (tick % 14)} nodes
            </div>
          </div>
        </div>

        <div className="p-3 flex-1 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[9.5px] text-amber-500/90">
            <span>04 SCANNER // GRAPH INDEX</span>
            <span className="tabular-nums text-amber-400">800 / {120 + (tick % 9)}</span>
          </div>
          <div className="flex items-center gap-3 my-auto">
            <div className="flex-1 grid grid-cols-10 gap-[2px]">
              {Array.from({ length: 50 }, (_, idx) => {
                const active = (idx + tick) % 5 === 0 || idx % 7 === 0;
                return (
                  <div
                    key={idx}
                    className="h-3"
                    style={{
                      backgroundColor: active ? '#F59E0B' : '#451A03',
                      opacity: active ? 0.92 : 0.45,
                    }}
                  />
                );
              })}
            </div>
            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
                <circle cx="32" cy="32" r="24" fill="none" stroke="#451A03" strokeWidth="5" />
                <circle
                  cx="32"
                  cy="32"
                  r="24"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="5"
                  strokeDasharray="150.8"
                  strokeDashoffset={32 - (tick % 8)}
                />
              </svg>
              <span className="absolute text-[10px] font-bold text-amber-400 tabular-nums">
                {syncPct}%
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between text-[9px] text-amber-500/80 tabular-nums">
            <span>INDEX LINKS</span>
            <span className="text-amber-400">{142 + (tick % 6)} synced</span>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'neural') {
    return (
      <div className={`flex flex-col h-full min-h-0 overflow-y-auto font-mono ${surfaceCls}`}>
        <div className={`px-3 py-2 border-b grid grid-cols-2 sm:grid-cols-4 gap-3 ${borderCls}`}>
          <div className="flex items-baseline gap-1.5 border-t border-cyan-400/60 pt-0.5">
            <span className="text-lg font-bold tabular-nums">{197 + estTokens}</span>
            <span className="text-[9px] text-slate-500">TOTAL</span>
          </div>
          <div className="flex items-baseline gap-1.5 border-t border-pink-500/60 pt-0.5">
            <span className="text-lg font-bold text-cyan-400 tabular-nums">~{medianLatency} ms</span>
            <span className="text-[9px] text-slate-500">LATENCY</span>
          </div>
          <div className="flex items-baseline gap-1.5 border-t border-purple-500/60 pt-0.5">
            <span className="text-lg font-bold text-pink-400 tabular-nums">${costStr}</span>
            <span className="text-[9px] text-slate-500">BURN</span>
          </div>
          <div className="flex items-baseline gap-1.5 border-t border-emerald-400/60 pt-0.5">
            <span className="text-lg font-bold text-emerald-400 tabular-nums">0.92</span>
            <span className="text-[9px] text-slate-500">CONF</span>
          </div>
        </div>

        <div className={`grid grid-cols-1 sm:grid-cols-2 border-b ${borderCls}`}>
          <div className={`p-3 border-b sm:border-b-0 sm:border-r ${borderCls} space-y-2 text-[9.5px]`}>
            <div className={mutedCls}>01 CONTEXT</div>
            {[
              ['vector', 82, '#22D3EE'],
              ['rules', 94, '#EC4899'],
              ['taste', 76, '#A855F7'],
              ['guard', 98, '#10B981'],
            ].map(([name, val, col]) => (
              <div key={String(name)} className="flex items-center gap-2">
                <span className="w-11 text-slate-500">{name}</span>
                <div className="flex-1 h-1.5 bg-white/[0.08]">
                  <div style={{ width: `${val}%`, backgroundColor: String(col) }} className="h-full" />
                </div>
              </div>
            ))}
            <div className="pt-1">
              <div className={`${mutedCls} mb-1`}>02 CONFIDENCE STREAM</div>
              <svg viewBox="0 0 210 34" className="w-full h-9 overflow-visible">
                <polyline
                  fill="none"
                  stroke="#22D3EE"
                  strokeWidth="1.3"
                  points={Array.from(
                    { length: 22 },
                    (_, i) => `${i * 10},${(17 + Math.sin(i * 0.55 + tick * 0.4) * 11).toFixed(1)}`
                  ).join(' ')}
                />
                <polyline
                  fill="none"
                  stroke="#EC4899"
                  strokeWidth="1.3"
                  points={Array.from(
                    { length: 22 },
                    (_, i) =>
                      `${i * 10},${(17 + Math.cos(i * 0.55 + tick * 0.4 + 1.1) * 10).toFixed(1)}`
                  ).join(' ')}
                />
              </svg>
            </div>
          </div>

          <div className="p-3 space-y-2 text-[9px]">
            <div className="flex items-center justify-between">
              <span className={mutedCls}>03 USE CASES</span>
              <span className="text-purple-400">4x ACTIVE</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                ['research', '0.94', '#22D3EE'],
                ['draft', '0.91', '#EC4899'],
                ['review', '0.96', '#A855F7'],
                ['deploy', '0.99', '#10B981'],
              ].map(([k, v, col]) => (
                <div
                  key={k}
                  className={`border ${borderCls} ${lightTheme ? 'bg-white' : 'bg-black/60'} px-2 py-1 flex items-center justify-between`}
                >
                  <span>{k}</span>
                  <span className="tabular-nums font-semibold" style={{ color: col }}>
                    {v}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-3 flex-1 min-h-0">
          <CodeRulesStepper
            title="start.py // 4-blade dispatch"
            accentColor="#A855F7"
            tick={tick}
            modelId={modelId}
            modules={contextModules}
            onToggle={onToggleContextModule}
            lightTheme={lightTheme}
          />
        </div>
      </div>
    );
  }

  if (mode === 'skillgraph') {
    return (
      <div
        className={`flex flex-col h-full min-h-0 overflow-y-auto font-mono ${
          lightTheme ? 'bg-[#f4f5f7] text-zinc-900' : 'bg-[#050103] text-rose-100'
        }`}
      >
        <div className={`grid grid-cols-1 sm:grid-cols-3 border-b ${borderCls}`}>
          <div className={`p-3 border-b sm:border-b-0 sm:border-r ${borderCls} flex flex-col justify-between gap-2 text-[9.5px]`}>
            <div className="flex items-center justify-between text-rose-400">
              <span>01 TOKEN USAGE</span>
              <span className="tabular-nums">{estTokens} TOK</span>
            </div>
            <div className="grid grid-cols-10 gap-[2px]">
              {Array.from({ length: 50 }, (_, i) => {
                const a = (i + tick) % 4 === 0;
                const b = (i + tick) % 11 === 0;
                return (
                  <div
                    key={i}
                    className="h-3"
                    style={{
                      backgroundColor: b ? '#FFFFFF' : a ? '#F43F5E' : '#4C0519',
                      opacity: b ? 0.95 : a ? 0.85 : 0.45,
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div className={`p-3 border-b sm:border-b-0 sm:border-r ${borderCls} flex flex-col justify-between gap-2 text-[9.5px]`}>
            <div className="space-y-1.5">
              <div className="text-rose-400">02 TASK SPLIT</div>
              {[
                ['research', 34, '#F43F5E'],
                ['review', 42, '#FB7185'],
                ['build', 24, '#38BDF8'],
              ].map(([k, v, col]) => (
                <div key={String(k)} className="space-y-0.5">
                  <div className="flex justify-between">
                    <span>{k}</span>
                    <span className="tabular-nums">{v}%</span>
                  </div>
                  <div className="h-1.5 bg-white/[0.08]">
                    <div style={{ width: `${v}%`, backgroundColor: String(col) }} className="h-full" />
                  </div>
                </div>
              ))}
            </div>
            <RulesBar
              modules={contextModules}
              onToggle={onToggleContextModule}
              accentColor="#F43F5E"
              lightTheme={lightTheme}
            />
          </div>

          <div className="p-3 flex flex-col justify-between gap-2">
            <div className="text-[9.5px] text-rose-400">03 TRANSFERS COST</div>
            <div>
              <div className="text-2xl font-bold text-rose-400 tabular-nums">$0.038</div>
              <svg viewBox="0 0 140 28" className="w-full h-7 mt-1 overflow-visible">
                <polyline
                  fill="none"
                  stroke="#F43F5E"
                  strokeWidth="1.2"
                  points={Array.from(
                    { length: 15 },
                    (_, i) => `${i * 10},${(14 + Math.sin(i * 0.7 + tick * 0.45) * 9).toFixed(1)}`
                  ).join(' ')}
                />
              </svg>
            </div>
            <div className="text-[9.5px] text-slate-400 tabular-nums">
              THROUGHPUT · 4,2{(tick % 9) + 1}0/s
            </div>
          </div>
        </div>

        <div className="p-3 flex-1 min-h-0">
          <CodeRulesStepper
            title="swarm // dependency_router.py"
            accentColor="#F43F5E"
            tick={tick}
            modelId={modelId}
            modules={contextModules}
            onToggle={onToggleContextModule}
            lightTheme={lightTheme}
          />
        </div>
      </div>
    );
  }

  // Default: PIPELINE / EMBER / GYROID / HYPERBOLOID / HOPF full multi-column telemetry deck
  const dispatchWorkers = [
    ['opus pull', 88, '#10B981'],
    ['kb.load', 74, '#FACC15'],
    ['score_head', 94, '#22D3EE'],
    ['draft', 68, '#EC4899'],
    ['gate_check', 91, '#A855F7'],
  ] as const;

  return (
    <div className={`flex flex-col h-full min-h-0 overflow-y-auto font-mono ${surfaceCls}`}>
      <div className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 border-b ${borderCls}`}>
        {/* STREAM + RULES */}
        <div className={`xl:col-span-4 p-3 border-b sm:border-b-0 sm:border-r ${borderCls} flex flex-col justify-between gap-2 text-[9.5px]`}>
          <div className="space-y-1.5">
            <div className={`flex items-center justify-between text-[9px] border-b pb-1 ${borderCls}`}>
              <span className={mutedCls}>STREAM</span>
              <span className="text-cyan-400 tabular-nums">4.1s</span>
            </div>
            {[
              ['scheduled', '09:30', '#22D3EE'],
              ['events', isStreaming ? '184/s' : '142/s', '#10B981'],
              ['queued', '08', '#F59E0B'],
              ['verified', '100%', '#EC4899'],
            ].map(([k, v, col]) => (
              <div key={k} className="flex items-center justify-between">
                <span className={mutedCls}>{k}</span>
                <span className="tabular-nums font-semibold" style={{ color: col }}>
                  {v}
                </span>
              </div>
            ))}
          </div>
          <div className={`pt-1.5 border-t ${borderCls}`}>
            <div className="text-[8.5px] text-slate-500 mb-1">RULES</div>
            <RulesBar
              modules={contextModules}
              onToggle={onToggleContextModule}
              accentColor="#22D3EE"
              lightTheme={lightTheme}
            />
          </div>
        </div>

        {/* DISPATCH 6 WORKERS */}
        <div className={`xl:col-span-5 p-3 border-b sm:border-b-0 xl:border-r ${borderCls} flex flex-col justify-between gap-2 text-[9.5px]`}>
          <div className={`flex items-center justify-between text-[9px] border-b pb-1 ${borderCls}`}>
            <span className={mutedCls}>DISPATCH</span>
            <span className="text-emerald-400 tabular-nums">6 workers</span>
          </div>
          <div className="space-y-1.5 my-auto">
            {dispatchWorkers.map(([name, base, col], idx) => {
              const pct = Math.min(100, base + ((tick + idx) % 6));
              return (
                <div key={name} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[9px]">
                    <span>{name}</span>
                    <span className="tabular-nums" style={{ color: col }}>
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-white/[0.08]">
                    <div
                      className="h-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: col }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* FORMULAS LIVE + OUTPUT GATE */}
        <div className="sm:col-span-2 xl:col-span-3 p-3 flex flex-col justify-between gap-2 text-[9.5px]">
          <div className={`flex items-center justify-between text-[9px] border-b pb-1 ${borderCls}`}>
            <span className={mutedCls}>FORMULAS — LIVE</span>
            <span className="text-amber-400">1/7</span>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[9px]">
              <span className={mutedCls}>max</span>
              <span className="text-amber-400 font-bold tabular-nums">100%</span>
            </div>
            <div className="h-2.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500" />
            <div className="pt-1 space-y-1">
              <div className="flex items-center justify-between">
                <span className={mutedCls}>chats</span>
                <span className="tabular-nums">{450 + (tick % 12)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className={mutedCls}>hit rate</span>
                <span className="text-emerald-400 tabular-nums">94.2%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className={mutedCls}>output gate</span>
                <span className="font-bold text-white bg-black/70 px-1.5 py-0.5 tabular-nums">
                  ${costStr}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="p-3 flex-1 min-h-0">
        <CodeRulesStepper
          title="pipeline // swarm_router.py"
          accentColor="#22D3EE"
          tick={tick}
          modelId={modelId}
          modules={contextModules}
          onToggle={onToggleContextModule}
          lightTheme={lightTheme}
        />
      </div>
    </div>
  );
}
