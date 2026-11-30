export type ProviderId = 'gemini' | 'openai' | 'anthropic';

export type ModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-3.1-flash-lite'
  | 'gpt-4o'
  | 'gpt-4.1-mini'
  | 'o3-mini'
  | 'claude-sonnet-4-5'
  | 'claude-3-7-sonnet-latest'
  | 'claude-3-5-haiku-latest';

export interface ModelOption {
  id: ModelId;
  provider: ProviderId;
  providerLabel: string;
  label: string;
  shortLabel: string;
  description: string;
}

export type RoleId = 'general' | 'architect' | 'editor' | 'analyst';

export interface AssistantRole {
  id: RoleId;
  name: string;
  subtitle: string;
  systemInstruction: string;
  starters: {
    title: string;
    prompt: string;
  }[];
}

export interface ContextModule {
  id: string;
  filename: string;
  label: string;
  instruction: string;
  enabled: boolean;
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataBase64: string;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  createdAt: number;
  model?: ModelId;
  provider?: ProviderId;
  latencyMs?: number;
  error?: string;
  attachments?: Attachment[];
}

export interface Conversation {
  id: string;
  title: string;
  roleId: RoleId;
  model: ModelId;
  messages: ChatMessage[];
  updatedAt: number;
  createdAt: number;
}

export type AccentId = 'amber' | 'magenta' | 'emerald' | 'silver' | 'cyan';
export type VisualMode =
  | 'pipeline'
  | 'vortex'
  | 'skillgraph'
  | 'ember'
  | 'brain'
  | 'terrain'
  | 'neural'
  | 'gyroid'
  | 'hyperboloid'
  | 'hopf';
export type CanvasSplit = 'split' | 'backdrop' | 'compact';
export type DensityLevel = 'low' | 'medium' | 'high';

export interface StudioSettings {
  accent: AccentId;
  visualMode: VisualMode;
  canvasSplit: CanvasSplit;
  particleDensity: DensityLevel;
  lightTheme: boolean;
  showGrid: boolean;
  fontSize: 'sm' | 'md' | 'lg';
  customSystemPrompt: string;
  brandTitle: string;
}

export type IntelligenceAction = 'summarize' | 'critique' | 'rewrite' | 'extract';
export type RewriteTone = 'concise' | 'executive' | 'technical' | 'friendly';

export interface IntelligenceResult {
  action: IntelligenceAction;
  summary?: string;
  keyTakeaway?: string;
  strengths?: string[];
  improvements?: string[];
  revisedVersion?: string;
  rewrittenText?: string;
  changeSummary?: string[];
  keyPoints?: string[];
  actionItems?: { task: string; priority: string }[];
  entities?: { name: string; category: string }[];
}

export interface ProviderStatus {
  gemini: boolean;
  openai: boolean;
  anthropic: boolean;
}
