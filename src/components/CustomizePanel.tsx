import React from 'react';
import { Download, RotateCcw } from 'lucide-react';
import {
  AccentId,
  CanvasSplit,
  DensityLevel,
  StudioSettings,
  VisualMode,
} from '../types';
import { ACCENT_PALETTES, DEFAULT_STUDIO_SETTINGS } from '../data/roles';

interface CustomizePanelProps {
  settings: StudioSettings;
  onChange: (next: StudioSettings) => void;
  onExportHtml: () => void;
}

const CLASSIC_MODES: { id: VisualMode; label: string }[] = [
  { id: 'pipeline', label: 'Decision Pipeline' },
  { id: 'vortex', label: 'Signal Vortex' },
  { id: 'skillgraph', label: 'Skill Swarm' },
  { id: 'ember', label: 'Ember Stream' },
  { id: 'brain', label: 'Second Brain' },
];

const CHROMATIC_MODES: { id: VisualMode; label: string }[] = [
  { id: 'terrain', label: 'Terrain Mesh' },
  { id: 'neural', label: 'Neural Web' },
  { id: 'gyroid', label: 'Gyroid Zero' },
  { id: 'hyperboloid', label: 'Ruled Manifold' },
  { id: 'hopf', label: 'Hopf Fibration' },
];

const CANVAS_SPLITS: { id: CanvasSplit; label: string }[] = [
  { id: 'split', label: 'Split Top' },
  { id: 'backdrop', label: 'Backdrop' },
  { id: 'compact', label: 'Compact' },
];

const DENSITIES: { id: DensityLevel; label: string }[] = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];

export function CustomizePanel({ settings, onChange }: CustomizePanelProps) {
  const accentKeys = Object.keys(ACCENT_PALETTES) as AccentId[];

  const update = <K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="p-4 space-y-4 text-xs overflow-y-auto h-full">
      <div className="space-y-1.5">
        <label className="block font-mono text-[10.5px] text-slate-400">
          Workspace Title
        </label>
        <input
          type="text"
          value={settings.brandTitle}
          onChange={(e) => update('brandTitle', e.target.value)}
          maxLength={36}
          className="w-full px-3 py-1.5 border border-white/15 bg-[#040507] font-mono text-xs text-white focus:outline-none focus:border-white/35"
        />
      </div>

      {/* Polarity Toggle (Dark Obsidian vs Light Render Farm from frame 00:04) */}
      <div className="space-y-1.5">
        <div className="font-mono text-[10.5px] text-slate-400">Stage Polarity</div>
        <div className="grid grid-cols-2 gap-1 p-1 border border-white/10 bg-[#040507]">
          <button
            type="button"
            onClick={() => update('lightTheme', false)}
            className={`py-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
              !settings.lightTheme ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Obsidian Dark
          </button>
          <button
            type="button"
            onClick={() => update('lightTheme', true)}
            className={`py-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
              settings.lightTheme ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Render Light
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="font-mono text-[10.5px] text-slate-400">Accent Palette</div>
        <div className="grid grid-cols-1 gap-1">
          {accentKeys.map((key) => {
            const p = ACCENT_PALETTES[key];
            const active = settings.accent === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => update('accent', key)}
                className={`flex items-center justify-between px-3 py-1.5 border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-white/35 bg-white/[0.08] text-white'
                    : 'border-white/10 bg-[#040507] text-slate-300 hover:border-white/20'
                }`}
              >
                <span className="font-mono text-[11px]">{p.name}</span>
                <span
                  className="w-3 h-3 border border-white/25"
                  style={{ backgroundColor: p.hex }}
                />
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="font-mono text-[10.5px] text-slate-400">Classic Studio Engines</div>
        <div className="grid grid-cols-2 gap-1">
          {CLASSIC_MODES.map((m) => {
            const active = settings.visualMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => update('visualMode', m.id)}
                className={`px-2 py-1.5 border font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-white/35 bg-white/[0.1] text-white'
                    : 'border-white/10 bg-[#040507] text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="font-mono text-[10.5px] text-slate-400">Chromatic Math Engines</div>
        <div className="grid grid-cols-2 gap-1">
          {CHROMATIC_MODES.map((m) => {
            const active = settings.visualMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => update('visualMode', m.id)}
                className={`px-2 py-1.5 border font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-white/35 bg-white/[0.1] text-white'
                    : 'border-white/10 bg-[#040507] text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="font-mono text-[10.5px] text-slate-400">Canvas Layout</div>
        <div className="grid grid-cols-3 gap-1 p-1 border border-white/10 bg-[#040507]">
          {CANVAS_SPLITS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => update('canvasSplit', item.id)}
              className={`py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                settings.canvasSplit === item.id
                  ? 'bg-white/15 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="font-mono text-[10.5px] text-slate-400">Particle Density</div>
        <div className="grid grid-cols-3 gap-1 p-1 border border-white/10 bg-[#040507]">
          {DENSITIES.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => update('particleDensity', d.id)}
              className={`py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                settings.particleDensity === d.id
                  ? 'bg-white/15 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="font-mono text-[10.5px] text-slate-400">Message Text Size</div>
        <div className="grid grid-cols-3 gap-1 p-1 border border-white/10 bg-[#040507]">
          {(['sm', 'md', 'lg'] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => update('fontSize', sz)}
              className={`py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                settings.fontSize === sz
                  ? 'bg-white/15 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {sz === 'sm' ? 'Compact' : sz === 'md' ? 'Standard' : 'Large'}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="font-mono text-[10.5px] text-slate-400">
            Custom System Instruction
          </label>
          {settings.customSystemPrompt && (
            <button
              type="button"
              onClick={() => update('customSystemPrompt', '')}
              className="text-[10.5px] font-mono text-slate-400 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
        <textarea
          value={settings.customSystemPrompt}
          onChange={(e) => update('customSystemPrompt', e.target.value)}
          rows={3}
          placeholder="Extra instructions applied across Gemini, ChatGPT, and Claude..."
          className="w-full px-3 py-2 border border-white/15 bg-[#040507] font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-white/35 resize-y"
        />
      </div>

      <button
        type="button"
        onClick={onExportHtml}
        className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 border border-white/25 bg-white/10 text-xs font-mono text-white hover:bg-white/15 transition-colors cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Export Session to HTML</span>
      </button>

      <button
        type="button"
        onClick={() => onChange(DEFAULT_STUDIO_SETTINGS)}
        className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 border border-white/15 bg-[#040507] text-xs font-mono text-slate-300 hover:text-white hover:border-white/30 transition-colors cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Reset Defaults</span>
      </button>
    </div>
  );
}
