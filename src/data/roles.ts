import { AssistantRole, ContextModule, ModelOption, StudioSettings } from '../types';

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: 'gemini-4-hydrogen',
    provider: 'gemini',
    providerLabel: 'Gemini',
    label: 'Gemini 4 Hydrogen',
    shortLabel: 'Hydrogen',
    description: 'General reasoning, synthesis, and multimodal analysis',
  },
  {
    id: 'gemini-3.1-flash-lite',
    provider: 'gemini',
    providerLabel: 'Gemini',
    label: 'Gemini 3.1 Flash Lite',
    shortLabel: 'Flash Lite',
    description: 'Ultra-low-latency streaming for rapid queries and edits',
  },
  {
    id: 'gpt-4o',
    provider: 'openai',
    providerLabel: 'ChatGPT',
    label: 'GPT-4o',
    shortLabel: 'GPT-4o',
    description: 'OpenAI flagship omni model (requires OPENAI_API_KEY)',
  },
  {
    id: 'gpt-4.1-mini',
    provider: 'openai',
    providerLabel: 'ChatGPT',
    label: 'GPT-4.1 Mini',
    shortLabel: 'GPT-4.1 Mini',
    description: 'Fast OpenAI reasoning model (requires OPENAI_API_KEY)',
  },
  {
    id: 'o3-mini',
    provider: 'openai',
    providerLabel: 'ChatGPT',
    label: 'OpenAI o3-mini',
    shortLabel: 'o3-mini',
    description: 'Compact STEM reasoning model (requires OPENAI_API_KEY)',
  },
  {
    id: 'claude-sonnet-4-5',
    provider: 'anthropic',
    providerLabel: 'Claude',
    label: 'Claude Sonnet 4.5',
    shortLabel: 'Sonnet 4.5',
    description: 'Anthropic balanced coding & writing model (requires ANTHROPIC_API_KEY)',
  },
  {
    id: 'claude-3-7-sonnet-latest',
    provider: 'anthropic',
    providerLabel: 'Claude',
    label: 'Claude 3.7 Sonnet',
    shortLabel: 'Claude 3.7',
    description: 'Anthropic hybrid reasoning model (requires ANTHROPIC_API_KEY)',
  },
  {
    id: 'claude-3-5-haiku-latest',
    provider: 'anthropic',
    providerLabel: 'Claude',
    label: 'Claude 3.5 Haiku',
    shortLabel: 'Haiku 3.5',
    description: 'Fast Anthropic subagent model (requires ANTHROPIC_API_KEY)',
  },
];

export const ASSISTANT_ROLES: AssistantRole[] = [
  {
    id: 'general',
    name: 'Command Generalist',
    subtitle: 'Direct multi-domain reasoning, systems planning, and execution',
    systemInstruction:
      'You are an operator-grade AI command assistant. Deliver crisp, structured responses using Markdown headings, tables, and fenced code blocks where appropriate. Avoid fluff.',
    starters: [
      {
        title: 'Design multi-agent pipeline',
        prompt: 'Architect a 4-stage AI dispatch pipeline with intake validation, vector retrieval, policy gate, and webhook delivery.',
      },
      {
        title: 'Audit system trade-offs',
        prompt: 'Compare SSE streaming vs WebSockets for real-time token telemetry and chat interfaces.',
      },
      {
        title: 'Synthesize weekly brief',
        prompt: 'Create a tight technical incident post-mortem template with root cause, timeline, and guardrails.',
      },
      {
        title: 'Explain neural routing',
        prompt: 'Explain semantic model routing between fast lite models and deep reasoning models to cut latency and cost.',
      },
    ],
  },
  {
    id: 'architect',
    name: 'Code Architect',
    subtitle: 'TypeScript systems, API resilience, and performance tuning',
    systemInstruction:
      'You are a Principal Systems Architect. Output production-grade code, surface failure modes, include complexity/latency considerations, and format code cleanly.',
    starters: [
      {
        title: 'Build retry queue',
        prompt: 'Write a TypeScript exponential-backoff retry wrapper with jitter and AbortSignal cancellation.',
      },
      {
        title: 'Optimize vector index',
        prompt: 'How do HNSW parameters (M, efConstruction, efSearch) affect recall versus p99 query latency?',
      },
      {
        title: 'Schema validation pattern',
        prompt: 'Show a strict runtime parser pattern for validating untrusted JSON payloads in Express.',
      },
      {
        title: 'Canvas 60fps loop',
        prompt: 'Explain how to optimize a 1,000-particle Canvas2D render loop to maintain 60fps without GC spikes.',
      },
    ],
  },
  {
    id: 'editor',
    name: 'Editorial Director',
    subtitle: 'High-signal technical prose, specs, and clarity rewrites',
    systemInstruction:
      'You are a Technical Editorial Director. Edit for maximum signal-to-noise ratio, active voice, and concrete precision.',
    starters: [
      {
        title: 'Tighten product spec',
        prompt: 'Give me a concise 5-section RFC template for shipping a new developer API endpoint.',
      },
      {
        title: 'Refine release notes',
        prompt: 'Turn a messy list of internal commits into crisp, user-facing release notes.',
      },
      {
        title: 'Clarify complex copy',
        prompt: 'What are the highest-leverage rules for cutting word count by 40% without losing technical accuracy?',
      },
      {
        title: 'Write executive summary',
        prompt: 'Draft a 120-word executive update summarizing a Q3 latency reduction initiative.',
      },
    ],
  },
  {
    id: 'analyst',
    name: 'Signal Analyst',
    subtitle: 'Token economics modeling, decision matrices, and structured data',
    systemInstruction:
      'You are a Quantitative Signal & Cost Analyst. Present findings in structured Markdown tables, prioritized recommendations, and clear quantitative assumptions.',
    starters: [
      {
        title: 'Model token economics',
        prompt: 'Build a cost-per-1M-requests model comparing tiered routing across fast lite and flagship models.',
      },
      {
        title: 'Evaluate vendor matrix',
        prompt: 'Create a weighted evaluation matrix for vector databases across recall, ops overhead, and cost.',
      },
      {
        title: 'Define telemetry KPIs',
        prompt: 'Contrast time-to-first-token (TTFT) with total generation latency for interactive chat UX.',
      },
      {
        title: 'Risk gate checklist',
        prompt: 'List quantitative guardrails and automated checks for deploying LLM workflows to production.',
      },
    ],
  },
];

export const DEFAULT_CONTEXT_MODULES: ContextModule[] = [
  {
    id: 'concise',
    filename: 'CLAUDE.md',
    label: 'Concise Operator Mode',
    instruction: 'Keep answers tightly structured, scannable, and free of conversational filler.',
    enabled: true,
  },
  {
    id: 'code-first',
    filename: 'architect.rules',
    label: 'Strict Type Safety',
    instruction: 'When writing code, enforce strict TypeScript types, explicit error handling, and zero placeholders.',
    enabled: true,
  },
  {
    id: 'citations',
    filename: 'guardrails.md',
    label: 'Verify Assumptions',
    instruction: 'Explicitly state assumptions, edge cases, and uncertainty rather than guessing.',
    enabled: false,
  },
  {
    id: 'tabular',
    filename: 'ledger.json',
    label: 'Tabular Trade-offs',
    instruction: 'Whenever comparing options, include a crisp Markdown comparison table.',
    enabled: false,
  },
];

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  accent: 'cyan',
  stageEngine: 'ops',
  visualMode: 'live',
  brain3dMode: 'pipeline',
  canvasSplit: 'split',
  particleDensity: 'high',
  lightTheme: false,
  showGrid: true,
  fontSize: 'md',
  customSystemPrompt: '',
  brandTitle: 'AI / OPS',
  mainAiName: 'OMNI·AI',
};

export const ACCENT_PALETTES = {
  amber: {
    name: 'Swarm Amber',
    hex: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.35)',
    secondary: '#FDE68A',
    textClass: 'text-amber-400',
    bgClass: 'bg-amber-500',
    borderClass: 'border-amber-500/40',
    softBgClass: 'bg-amber-500/10',
  },
  magenta: {
    name: 'Vortex Rose',
    hex: '#EC4899',
    glow: 'rgba(236, 72, 153, 0.38)',
    secondary: '#F9A8D4',
    textClass: 'text-pink-400',
    bgClass: 'bg-pink-500',
    borderClass: 'border-pink-500/40',
    softBgClass: 'bg-pink-500/10',
  },
  emerald: {
    name: 'Cost Emerald',
    hex: '#10B981',
    glow: 'rgba(16, 185, 129, 0.35)',
    secondary: '#6EE7B7',
    textClass: 'text-emerald-400',
    bgClass: 'bg-emerald-500',
    borderClass: 'border-emerald-500/40',
    softBgClass: 'bg-emerald-500/10',
  },
  silver: {
    name: 'Confidence Mono',
    hex: '#E2E8F0',
    glow: 'rgba(226, 232, 240, 0.25)',
    secondary: '#94A3B8',
    textClass: 'text-slate-200',
    bgClass: 'bg-slate-200',
    borderClass: 'border-slate-300/40',
    softBgClass: 'bg-slate-200/10',
  },
  cyan: {
    name: 'Pipeline Cyan',
    hex: '#22D3EE',
    glow: 'rgba(34, 211, 238, 0.38)',
    secondary: '#A5F3FC',
    textClass: 'text-cyan-400',
    bgClass: 'bg-cyan-500',
    borderClass: 'border-cyan-500/40',
    softBgClass: 'bg-cyan-500/10',
  },
} as const;

export function getRoleById(id: string): AssistantRole {
  return ASSISTANT_ROLES.find((r) => r.id === id) || ASSISTANT_ROLES[0];
}

export function getModelOption(id: string): ModelOption {
  return MODEL_OPTIONS.find((m) => m.id === id) || MODEL_OPTIONS[0];
}
