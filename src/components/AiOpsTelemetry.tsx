import React, { useMemo } from 'react';
import { VisualMode } from '../types';
import { AI_OPS_MODES, hslCol } from './AiOpsStage';

export const TELEMETRY_NODE_NAMES = [
  'agent_list',
  'context_map',
  'tool_calls',
  'skill_grid',
  'tokens',
  'queue',
  'latency',
  'cost_budget',
  'index_shard',
  'memory_diff',
  'cache_hit',
  'eval_deploy',
  'router',
  'embed',
  'commit',
  'trace',
] as const;

interface AiOpsTelemetryProps {
  mode: VisualMode;
  tick: number;
  isStreaming: boolean;
  estTokens: number;
  lastLatency: number | null;
  costStr: string;
  messageCount: number;
  lightTheme?: boolean;
}

export function AiOpsTriStrip({
  mode,
  tick,
  isStreaming,
  lightTheme = false,
}: {
  mode: VisualMode;
  tick: number;
  isStreaming: boolean;
  lightTheme?: boolean;
}) {
  const modeIdx = Math.max(
    0,
    AI_OPS_MODES.findIndex((m) => m.id === mode)
  );
  const modeSpec = AI_OPS_MODES[modeIdx];
  const h = modeSpec.h;
  const lum = lightTheme ? 38 : 62;
  const primaryCol = hslCol(h[0], 1, lum);
  const secondaryCol = hslCol(h[2], 1, lum);

  const T = tick * 0.28 * (isStreaming ? 1.45 : 1);
  const formulaLabel = modeSpec.formula.split(' · ')[0];
  const pathsCount = 120 + ((tick * 17 + modeIdx * 31) % 200);
  const cadenceLabel = (['analytic', 'parallel', 'continuous', 'periodic'] as const)[modeIdx % 4];

  const lissajousPts = useMemo(() => {
    const TAU = Math.PI * 2;
    let p = '';
    for (let i = 0; i <= 72; i++) {
      const t = (i / 72) * TAU;
      const x = (50 + 42 * Math.sin(3 * t + T)).toFixed(1);
      const y = (20 + 17 * Math.sin(2 * t)).toFixed(1);
      p += `${x},${y} `;
    }
    return p.trim();
  }, [T]);

  const densityBars = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const hBar =
          Math.exp(-Math.pow(i - 14 + 4 * Math.sin(T * 0.7), 2) / 26) * 34 + 2;
        return hBar;
      }),
    [T]
  );

  return (
    <section
      className={`grid grid-cols-3 gap-[1px] border-b shrink-0 font-mono ${
        lightTheme ? 'bg-zinc-300 border-zinc-300' : 'bg-[#161b26] border-[#161b26]'
      }`}
    >
      {/* 1. PHASE / PORTRAIT */}
      <div
        className={`px-2 py-1.5 sm:px-3 sm:py-2 min-w-0 ${
          lightTheme ? 'bg-[#f4f5f7] text-zinc-700' : 'bg-[#080a10] text-[#cfd8e3]'
        }`}
      >
        <h4
          className={`m-0 mb-0.5 sm:mb-1 font-normal tracking-[0.08em] sm:tracking-[0.12em] text-[8px] sm:text-[9px] truncate ${
            lightTheme ? 'text-zinc-500' : 'text-[#5b6676]'
          }`}
        >
          PHASE / PORTRAIT
        </h4>
        <b
          className={`block font-normal text-[11px] sm:text-[13px] mb-1 truncate ${
            lightTheme ? 'text-zinc-950' : 'text-white'
          }`}
        >
          {formulaLabel}
        </b>
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="w-full h-[26px] sm:h-[38px] block">
          <polyline points={lissajousPts} fill="none" stroke={primaryCol} strokeWidth="1.25" />
        </svg>
      </div>

      {/* 2. FIELD / DENSITY */}
      <div
        className={`px-2 py-1.5 sm:px-3 sm:py-2 min-w-0 ${
          lightTheme ? 'bg-[#f4f5f7] text-zinc-700' : 'bg-[#080a10] text-[#cfd8e3]'
        }`}
      >
        <h4
          className={`m-0 mb-0.5 sm:mb-1 font-normal tracking-[0.08em] sm:tracking-[0.12em] text-[8px] sm:text-[9px] truncate ${
            lightTheme ? 'text-zinc-500' : 'text-[#5b6676]'
          }`}
        >
          FIELD / DENSITY
        </h4>
        <b
          className={`block font-normal text-[11px] sm:text-[13px] mb-1 truncate tabular-nums ${
            lightTheme ? 'text-zinc-950' : 'text-white'
          }`}
        >
          {pathsCount} paths
        </b>
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="w-full h-[26px] sm:h-[38px] block">
          {densityBars.map((v, i) => (
            <rect
              key={i}
              x={i * 3.6}
              y={40 - v}
              width="2.4"
              height={v}
              fill={secondaryCol}
            />
          ))}
        </svg>
      </div>

      {/* 3. ROUTE / ACTIVITY */}
      <div
        className={`px-2 py-1.5 sm:px-3 sm:py-2 min-w-0 ${
          lightTheme ? 'bg-[#f4f5f7] text-zinc-700' : 'bg-[#080a10] text-[#cfd8e3]'
        }`}
      >
        <h4
          className={`m-0 mb-0.5 sm:mb-1 font-normal tracking-[0.08em] sm:tracking-[0.12em] text-[8px] sm:text-[9px] truncate ${
            lightTheme ? 'text-zinc-500' : 'text-[#5b6676]'
          }`}
        >
          ROUTE / ACTIVITY
        </h4>
        <b
          className={`block font-normal text-[11px] sm:text-[13px] mb-1 truncate ${
            lightTheme ? 'text-zinc-950' : 'text-white'
          }`}
        >
          {cadenceLabel}
        </b>
        <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] sm:grid-cols-[repeat(14,minmax(0,1fr))] gap-[1.5px] sm:gap-[2px]">
          {Array.from({ length: 42 }, (_, cellIdx) => {
            const alpha =
              0.12 +
              0.84 *
                Math.abs(Math.sin(tick * 0.38 + cellIdx * 0.61 + modeIdx * 0.9));
            return (
              <span
                key={cellIdx}
                className={`block aspect-square ${cellIdx >= 21 ? 'hidden sm:block' : ''}`}
                style={{
                  backgroundColor: hslCol(h[(cellIdx + modeIdx) % 4], alpha, lum - 2),
                }}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function AiOpsKpiStrip({
  mode,
  tick,
  isStreaming,
  estTokens,
  lastLatency,
  costStr,
  messageCount,
  lightTheme = false,
}: AiOpsTelemetryProps) {
  const modeSpec = AI_OPS_MODES.find((m) => m.id === mode) || AI_OPS_MODES[0];
  const primaryCol = hslCol(modeSpec.h[0], 1, lightTheme ? 38 : 65);

  const tokensRate = isStreaming
    ? `${740 + ((tick * 37) % 420)}k`
    : `${Math.max(310, (estTokens % 600) + 320 + ((tick * 13) % 90))}k`;
  const agentCount = isStreaming ? 24 + (tick % 9) : 12 + ((tick * 3 + messageCount) % 16);
  const cachePct = (88.4 + ((tick * 7) % 109) / 10).toFixed(1);
  const latencyDisplay = lastLatency !== null ? `${lastLatency}ms` : `${32 + ((tick * 11) % 48)}ms`;
  const uptimeDisplay = `99.9${7 + (tick % 3)}%`;

  const cells = [
    { label: 'TOKENS / S', value: tokensRate, delta: isStreaming ? 'streaming' : 'live' },
    { label: 'AGENTS', value: String(agentCount), delta: 'live' },
    { label: 'COST / HR', value: `$${costStr}`, delta: `${messageCount} msgs` },
    { label: 'CACHE HIT', value: `${cachePct}%`, delta: 'live' },
    { label: 'LATENCY', value: latencyDisplay, delta: lastLatency ? 'measured' : 'live' },
    { label: 'UPTIME', value: uptimeDisplay, delta: 'nominal' },
  ];

  return (
    <section
      className={`grid grid-cols-3 sm:grid-cols-6 gap-[1px] border-b shrink-0 font-mono ${
        lightTheme ? 'bg-zinc-300 border-zinc-300' : 'bg-[#161b26] border-[#161b26]'
      }`}
    >
      {cells.map((cell) => (
        <div
          key={cell.label}
          className={`px-2 py-1 sm:px-3 sm:py-1.5 ${
            lightTheme ? 'bg-[#f4f5f7] text-zinc-600' : 'bg-[#080a10] text-[#5b6676]'
          }`}
        >
          <div className="text-[8.5px] sm:text-[9.5px] tracking-[0.06em] sm:tracking-[0.08em] truncate">
            {cell.label}
          </div>
          <div
            className={`text-[14px] sm:text-[17px] leading-tight mt-0.5 tabular-nums truncate ${
              lightTheme ? 'text-zinc-950' : 'text-white'
            }`}
          >
            {cell.value}
          </div>
          <div className="text-[8.5px] sm:text-[9.5px] mt-0.5 tabular-nums truncate" style={{ color: primaryCol }}>
            &#9650; {cell.delta}
          </div>
        </div>
      ))}
    </section>
  );
}

export function AiOpsCardGrid({
  mode,
  tick,
  isStreaming,
  costStr,
  lightTheme = false,
}: Omit<AiOpsTelemetryProps, 'estTokens' | 'lastLatency' | 'messageCount'>) {
  const modeSpec = AI_OPS_MODES.find((m) => m.id === mode) || AI_OPS_MODES[0];
  const h = modeSpec.h;
  const lum = lightTheme ? 40 : 62;
  const primaryCol = hslCol(h[0], 1, lightTheme ? 38 : 65);
  const secondaryCol = hslCol(h[2], 1, lightTheme ? 42 : 62);

  const cards = useMemo(() => {
    const phase = tick * 0.42 + (isStreaming ? tick * 0.25 : 0);
    return TELEMETRY_NODE_NAMES.map((name, idx) => {
      const series = Array.from({ length: 28 }, (_, j) => {
        const wave = 0.5 + 0.34 * Math.sin(phase + idx * 0.7 + j * 0.44);
        const ripple = 0.14 * Math.cos(j * 0.9 - phase * 1.3 + idx);
        return Math.max(0.08, Math.min(0.96, wave + ripple));
      });
      const metricHeader = 14 + ((idx * 17 + tick * 3) % 85);
      return {
        name,
        idx,
        type: idx % 6,
        series,
        metricHeader,
        hue: h[idx % 4],
      };
    });
  }, [tick, isStreaming, h]);

  return (
    <div
      className={`grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-[1px] font-mono ${
        lightTheme ? 'bg-zinc-300' : 'bg-[#161b26]'
      }`}
    >
      {cards.map((card) => {
        const strokeCol = hslCol(card.hue, 0.95, lum);
        const fillAlpha = hslCol(card.hue, 0.18, lum);

        return (
          <div
            key={card.name}
            className={`relative p-2.5 min-h-[108px] overflow-hidden ${
              lightTheme ? 'bg-[#f8f9fb] text-zinc-700' : 'bg-[#080a10] text-[#cfd8e3]'
            }`}
          >
            <div
              className="absolute inset-x-0 top-0 h-[2px]"
              style={{
                background: `linear-gradient(90deg, ${primaryCol}, ${secondaryCol}, transparent)`,
              }}
            />

            <h4
              className={`m-0 mb-1.5 text-[10px] font-normal tracking-[0.12em] flex items-center justify-between ${
                lightTheme ? 'text-zinc-500' : 'text-[#5b6676]'
              }`}
            >
              <span className="truncate">{card.name.toUpperCase().replace('_', ' ')}</span>
              <span className="tabular-nums shrink-0" style={{ color: primaryCol }}>
                {card.metricHeader}
              </span>
            </h4>

            {card.type === 0 && (
              <svg viewBox="0 0 180 60" preserveAspectRatio="none" className="w-full h-[58px] block">
                <polygon
                  points={`0,60 ${card.series
                    .map((v, i) => `${((i * 180) / 27).toFixed(1)},${(58 - v * 50).toFixed(1)}`)
                    .join(' ')} 180,60`}
                  fill={fillAlpha}
                />
                <polyline
                  points={card.series
                    .map((v, i) => `${((i * 180) / 27).toFixed(1)},${(58 - v * 50).toFixed(1)}`)
                    .join(' ')}
                  fill="none"
                  stroke={strokeCol}
                  strokeWidth="1.5"
                />
              </svg>
            )}

            {card.type === 1 && (
              <svg viewBox="0 0 180 60" preserveAspectRatio="none" className="w-full h-[58px] block">
                {card.series.map((v, i) => (
                  <rect
                    key={i}
                    x={i * 6.5}
                    y={60 - v * 56}
                    width="4.4"
                    height={v * 56}
                    fill={hslCol(h[i % 4], 0.9, lum)}
                  />
                ))}
              </svg>
            )}

            {card.type === 2 && (
              <div>
                <div
                  className={`text-[26px] leading-tight mt-2 tabular-nums ${
                    lightTheme ? 'text-zinc-950' : 'text-white'
                  }`}
                  style={lightTheme ? undefined : { textShadow: `0 0 18px ${secondaryCol}` }}
                >
                  ${(Number(costStr) * (1 + card.idx * 0.4) + (tick % 7) * 0.35).toFixed(2)}
                </div>
                <div
                  className={`flex items-center justify-between text-[10px] mt-1 ${
                    lightTheme ? 'text-zinc-500' : 'text-[#5b6676]'
                  }`}
                >
                  <span>per session</span>
                  <span style={{ color: primaryCol }}>{isStreaming ? 'stream' : 'live'}</span>
                </div>
              </div>
            )}

            {card.type === 3 && (
              <div className="grid grid-cols-10 gap-[2px] pt-0.5">
                {Array.from({ length: 40 }, (_, cellIdx) => {
                  const alpha =
                    0.12 +
                    0.82 *
                      Math.abs(Math.sin(tick * 0.35 + cellIdx * 0.55 + card.idx));
                  return (
                    <span
                      key={cellIdx}
                      className="block aspect-square"
                      style={{
                        backgroundColor: hslCol(h[(cellIdx + card.idx) % 4], alpha, lum - 4),
                      }}
                    />
                  );
                })}
              </div>
            )}

            {card.type === 4 && (
              <div className="space-y-0.5 text-[10px]">
                {(['router', 'embed', 'commit', 'cache'] as const).map((k, rIdx) => {
                  const suffix = (['index', 'queue', 'task'] as const)[(tick + rIdx + card.idx) % 3];
                  const val = (140 + ((card.idx * 73 + rIdx * 91 + tick * 19) % 720) + 0.4).toFixed(1);
                  return (
                    <div
                      key={k}
                      className={`flex items-center justify-between leading-[1.45] ${
                        lightTheme ? 'text-zinc-500' : 'text-[#5b6676]'
                      }`}
                    >
                      <span className="truncate">
                        {k}.{suffix}
                      </span>
                      <span
                        className={`tabular-nums ${lightTheme ? 'text-zinc-900' : 'text-[#cfd8e3]'}`}
                      >
                        {val}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {card.type === 5 && (() => {
              const pct = 52 + ((card.idx * 13 + tick * 5) % 44);
              return (
                <div className="flex items-center justify-center pt-0.5">
                  <svg viewBox="0 0 60 60" className="w-[62px] h-[62px] block">
                    <circle
                      cx="30"
                      cy="30"
                      r="23"
                      fill="none"
                      stroke={lightTheme ? '#d4d4d8' : '#161b26'}
                      strokeWidth="4"
                    />
                    <circle
                      cx="30"
                      cy="30"
                      r="23"
                      fill="none"
                      stroke={strokeCol}
                      strokeWidth="4"
                      strokeLinecap="butt"
                      strokeDasharray={`${(pct * 1.445).toFixed(1)} 145`}
                      transform="rotate(-90 30 30)"
                    />
                    <text
                      x="30"
                      y="34"
                      fill={lightTheme ? '#09090b' : '#ffffff'}
                      fontSize="11"
                      textAnchor="middle"
                    >
                      {pct}%
                    </text>
                  </svg>
                </div>
              );
            })()}
          </div>
        );
      })}
    </div>
  );
}

export function AiOpsTicker({
  tick,
  lightTheme = false,
}: {
  tick: number;
  lightTheme?: boolean;
}) {
  const tickerText = useMemo(() => {
    const seg = TELEMETRY_NODE_NAMES.map(
      (n, idx) => `${n} ${(180 + ((idx * 97 + tick * 7) % 690) + 0.3).toFixed(1)}`
    ).join('  ·  ');
    return `${seg}  ·  ${seg}  ·  `;
  }, [tick]);

  return (
    <div
      className={`border-t overflow-hidden whitespace-nowrap py-1 font-mono text-[10px] shrink-0 ${
        lightTheme
          ? 'border-zinc-300 bg-[#f4f5f7] text-zinc-600'
          : 'border-[#161b26] bg-[#040508] text-[#5b6676]'
      }`}
    >
      <div className="ai-ops-tick">{tickerText}</div>
    </div>
  );
}
