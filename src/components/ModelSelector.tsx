import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { AccentId, ModelId, ProviderStatus } from '../types';
import { ACCENT_PALETTES, MODEL_OPTIONS, getModelOption } from '../data/roles';

interface ModelSelectorProps {
  selectedModel: ModelId;
  providerStatus: ProviderStatus;
  accent: AccentId;
  onSelect: (modelId: ModelId) => void;
}

export function ModelSelector({
  selectedModel,
  providerStatus,
  accent,
  onSelect,
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const current = getModelOption(selectedModel);
  const palette = ACCENT_PALETTES[accent];

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const groups: { provider: 'gemini' | 'openai' | 'anthropic'; title: string }[] = [
    { provider: 'gemini', title: 'Google Gemini' },
    { provider: 'openai', title: 'OpenAI ChatGPT' },
    { provider: 'anthropic', title: 'Anthropic Claude' },
  ];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1.5 sm:py-1 border border-white/[0.14] bg-[#040507] hover:border-white/30 text-[11px] font-mono text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <span className="text-slate-400 hidden sm:inline">{current.providerLabel}</span>
        <span aria-hidden="true" className="text-slate-600 hidden sm:inline">/</span>
        <span className="truncate max-w-[115px] sm:max-w-none" style={{ color: palette.hex }}>
          {current.shortLabel}
        </span>
        <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="fixed inset-x-3 top-12 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-1 sm:w-80 border border-white/15 bg-[#040507] shadow-2xl z-50 overflow-hidden">
          <div className="px-3 py-2 border-b border-white/10 font-mono text-[10.5px] text-slate-400 flex items-center justify-between">
            <span>Select Active Model</span>
            <span>Multi-Provider</span>
          </div>
          <div className="max-h-[70dvh] sm:max-h-96 overflow-y-auto p-1.5 space-y-2">
            {groups.map((grp) => {
              const items = MODEL_OPTIONS.filter((m) => m.provider === grp.provider);
              const available = providerStatus[grp.provider];

              return (
                <div key={grp.provider} className="space-y-1">
                  <div className="px-2 pt-1 flex items-center justify-between font-mono text-[10px] text-slate-500">
                    <span>{grp.title}</span>
                    <span>{available ? 'Ready' : 'Key Required'}</span>
                  </div>
                  {items.map((opt) => {
                    const active = opt.id === selectedModel;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onSelect(opt.id);
                          setOpen(false);
                        }}
                        className={`w-full flex items-start justify-between gap-2 px-2.5 py-2.5 sm:py-1.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-white/[0.08] text-white'
                            : 'text-slate-300 hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-medium flex items-center gap-2">
                            <span>{opt.label}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 leading-snug mt-0.5">
                            {opt.description}
                          </div>
                        </div>
                        {active && (
                          <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: palette.hex }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
