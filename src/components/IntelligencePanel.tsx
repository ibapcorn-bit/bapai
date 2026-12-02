import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  FileText,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  AccentId,
  IntelligenceAction,
  IntelligenceResult,
  RewriteTone,
  StudioSettings,
} from '../types';
import { ACCENT_PALETTES } from '../data/roles';
import { CustomizePanel } from './CustomizePanel';

interface IntelligencePanelProps {
  activeTab: 'intelligence' | 'customize';
  onTabChange: (tab: 'intelligence' | 'customize') => void;
  draft: string;
  onDraftChange: (value: string) => void;
  onSendToChat: (text: string) => void;
  latestAssistantText?: string;
  settings: StudioSettings;
  onSettingsChange: (next: StudioSettings) => void;
  onExportHtml: () => void;
  accent: AccentId;
  onClose: () => void;
}

const ACTIONS: { id: IntelligenceAction; label: string }[] = [
  { id: 'summarize', label: 'Summarize' },
  { id: 'critique', label: 'Critique' },
  { id: 'rewrite', label: 'Rewrite' },
  { id: 'extract', label: 'Extract' },
];

const TONES: { id: RewriteTone; label: string }[] = [
  { id: 'concise', label: 'Concise' },
  { id: 'executive', label: 'Executive' },
  { id: 'technical', label: 'Technical' },
  { id: 'friendly', label: 'Friendly' },
];

export function IntelligencePanel({
  activeTab,
  onTabChange,
  draft,
  onDraftChange,
  onSendToChat,
  latestAssistantText,
  settings,
  onSettingsChange,
  onExportHtml,
  accent,
  onClose,
}: IntelligencePanelProps) {
  const [action, setAction] = useState<IntelligenceAction>('critique');
  const [tone, setTone] = useState<RewriteTone>('concise');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IntelligenceResult | null>(null);
  const [copied, setCopied] = useState(false);

  const palette = ACCENT_PALETTES[accent];

  const runAnalysis = async () => {
    if (!draft.trim()) {
      setError('Paste or write content above before running analysis.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: draft,
          action,
          tone: action === 'rewrite' ? tone : undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to analyze content.');
      }

      setResult(data as IntelligenceResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete analysis.');
    } finally {
      setIsLoading(false);
    }
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <section className="w-full sm:w-[400px] xl:w-[420px] h-full flex flex-col border-l border-white/10 bg-[#080A0E] shrink-0">
      {/* Header Tabs */}
      <div className="px-3.5 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-0.5 border border-white/10 bg-[#050608]">
          <button
            type="button"
            onClick={() => onTabChange('intelligence')}
            className={`px-3 py-1.5 sm:py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'intelligence'
                ? 'bg-white/15 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Intelligence
          </button>
          <button
            type="button"
            onClick={() => onTabChange('customize')}
            className={`px-3 py-1.5 sm:py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'customize'
                ? 'bg-white/15 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Customize
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector panel"
          className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {activeTab === 'customize' ? (
        <CustomizePanel settings={settings} onChange={onSettingsChange} onExportHtml={onExportHtml} />
      ) : (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Controls & Editor */}
          <div className="p-4 space-y-3.5 border-b border-white/10">
            <div className="grid grid-cols-4 gap-1 p-1 border border-white/10 bg-[#050608]">
              {ACTIONS.map((item) => {
                const active = action === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAction(item.id)}
                    className={`px-2 py-1.5 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {action === 'rewrite' && (
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-mono text-[11px] text-slate-400 shrink-0">Tone</span>
                <div className="flex items-center gap-1 flex-wrap">
                  {TONES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTone(t.id)}
                      className={`px-2 py-1.5 sm:py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        tone === t.id
                          ? 'bg-white/20 text-white'
                          : 'bg-[#050608] border border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
                <span>Buffer Draft</span>
                <div className="flex items-center gap-2.5">
                  {latestAssistantText && latestAssistantText !== draft && (
                    <button
                      type="button"
                      onClick={() => onDraftChange(latestAssistantText)}
                      className="text-[10.5px] hover:text-white cursor-pointer"
                      style={{ color: palette.hex }}
                    >
                      Pull Last Reply
                    </button>
                  )}
                  <span className="tabular-nums">{draft.length.toLocaleString()} chars</span>
                </div>
              </div>
              <textarea
                value={draft}
                onChange={(e) => onDraftChange(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isLoading && draft.trim()) {
                    e.preventDefault();
                    void runAnalysis();
                  }
                }}
                rows={4}
                placeholder="Paste notes, code, or click 'Pull Last Reply' to inspect..."
                className="w-full border border-white/10 bg-[#050608] px-3 py-2 font-mono text-[16px] sm:text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-white/25 resize-y"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onDraftChange('');
                  setResult(null);
                  setError(null);
                }}
                disabled={!draft && !result}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-white/10 text-xs font-mono text-slate-400 hover:text-white disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>

              <button
                type="button"
                onClick={runAnalysis}
                disabled={isLoading || !draft.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-mono font-medium text-slate-950 disabled:opacity-45 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                style={{ backgroundColor: palette.hex }}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Running...</span>
                  </>
                ) : (
                  <>
                    <span>Run {ACTIONS.find((a) => a.id === action)?.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>

            {error && (
              <div className="border border-red-500/40 bg-red-950/40 px-3 py-2 font-mono text-xs text-red-300">
                {error}
              </div>
            )}
          </div>

          {/* Results */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {isLoading ? (
              <div className="space-y-3 animate-pulse">
                <div className="h-3.5 bg-white/10 w-1/3" />
                <div className="h-16 bg-white/[0.05] border border-white/[0.06]" />
                <div className="h-3.5 bg-white/10 w-1/2" />
                <div className="h-24 bg-white/[0.05] border border-white/[0.06]" />
              </div>
            ) : !result ? (
              <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center px-4">
                <FileText className="w-6 h-6 text-slate-600 mb-2.5" />
                <p className="font-mono text-xs text-slate-300">Intelligence Buffer Ready</p>
                <p className="mt-1 text-xs text-slate-500 max-w-xs">
                  Run Summarize, Critique, Rewrite, or structured Entity Extraction powered by Gemini.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {result.action === 'summarize' && (
                  <>
                    {result.keyTakeaway && (
                      <div className="border border-white/10 bg-[#050608] p-3 space-y-1">
                        <div className="font-mono text-[11px] text-slate-400">Key Takeaway</div>
                        <p className="text-slate-100 leading-relaxed">{result.keyTakeaway}</p>
                      </div>
                    )}
                    {result.summary && (
                      <div className="space-y-1">
                        <div className="font-mono text-[11px] text-slate-400">Summary</div>
                        <p className="text-slate-300 leading-relaxed">{result.summary}</p>
                      </div>
                    )}
                    {result.keyPoints && result.keyPoints.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="font-mono text-[11px] text-slate-400">Key Points</div>
                        <ul className="list-disc pl-4 space-y-1 text-slate-300">
                          {result.keyPoints.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}

                {result.action === 'critique' && (
                  <>
                    {result.strengths && (
                      <div className="space-y-1.5">
                        <div className="font-mono text-[11px] text-emerald-400">Strengths</div>
                        <ul className="list-disc pl-4 space-y-1 text-slate-300">
                          {result.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {result.improvements && (
                      <div className="space-y-1.5">
                        <div className="font-mono text-[11px] text-amber-400">Improvements</div>
                        <ul className="list-disc pl-4 space-y-1 text-slate-300">
                          {result.improvements.map((imp, i) => (
                            <li key={i}>{imp}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {result.revisedVersion && (
                      <div className="border border-white/10 bg-[#050608] p-3 space-y-2.5">
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="text-slate-400">Revised Output</span>
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => void copyText(result.revisedVersion!)}
                              className="inline-flex items-center gap-1 text-slate-400 hover:text-white cursor-pointer"
                            >
                              {copied ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{copied ? 'Copied' : 'Copy'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDraftChange(result.revisedVersion!)}
                              className="hover:underline cursor-pointer"
                              style={{ color: palette.hex }}
                            >
                              Apply
                            </button>
                          </div>
                        </div>
                        <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">
                          {result.revisedVersion}
                        </p>
                      </div>
                    )}
                  </>
                )}

                {result.action === 'rewrite' && result.rewrittenText && (
                  <>
                    <div className="border border-white/10 bg-[#050608] p-3 space-y-2.5">
                      <div className="flex items-center justify-between font-mono text-[11px]">
                        <span className="text-slate-400">Rewritten Buffer</span>
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => void copyText(result.rewrittenText!)}
                            className="inline-flex items-center gap-1 text-slate-400 hover:text-white cursor-pointer"
                          >
                            {copied ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copied ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDraftChange(result.rewrittenText!)}
                            className="hover:underline cursor-pointer"
                            style={{ color: palette.hex }}
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                      <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {result.rewrittenText}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onSendToChat(`Continue working from this revised draft:\n\n${result.rewrittenText}`)
                      }
                      className="w-full py-2 px-3 border border-white/10 bg-[#050608] font-mono text-[11px] text-slate-300 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
                    >
                      Send Draft to Terminal
                    </button>
                  </>
                )}

                {result.action === 'extract' && (
                  <>
                    {result.summary && (
                      <div className="space-y-1">
                        <div className="font-mono text-[11px] text-slate-400">Summary</div>
                        <p className="text-slate-300 leading-relaxed">{result.summary}</p>
                      </div>
                    )}
                    {result.actionItems && result.actionItems.length > 0 && (
                      <div className="border border-white/10 overflow-hidden bg-[#050608]">
                        <table className="w-full text-left font-mono text-[11px] border-collapse">
                          <thead className="bg-white/[0.04] border-b border-white/10 text-slate-400">
                            <tr>
                              <th className="px-2.5 py-2">Action Item</th>
                              <th className="px-2.5 py-2 text-right">Priority</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06]">
                            {result.actionItems.map((item, idx) => (
                              <tr key={idx}>
                                <td className="px-2.5 py-2 text-slate-200">{item.task}</td>
                                <td className="px-2.5 py-2 text-right text-slate-400 whitespace-nowrap">
                                  {item.priority}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {result.entities && result.entities.length > 0 && (
                      <div className="border border-white/10 overflow-hidden bg-[#050608]">
                        <table className="w-full text-left font-mono text-[11px] border-collapse">
                          <thead className="bg-white/[0.04] border-b border-white/10 text-slate-400">
                            <tr>
                              <th className="px-2.5 py-2">Entity</th>
                              <th className="px-2.5 py-2 text-right">Category</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06]">
                            {result.entities.map((ent, idx) => (
                              <tr key={idx}>
                                <td className="px-2.5 py-2 text-slate-200">{ent.name}</td>
                                <td className="px-2.5 py-2 text-right text-slate-400 whitespace-nowrap">
                                  {ent.category}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
