import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Copy,
  Download,
  FileCode,
  FileText,
  Menu,
  Paperclip,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import {
  ACCENT_PALETTES,
  ASSISTANT_ROLES,
  DEFAULT_CONTEXT_MODULES,
  DEFAULT_STUDIO_SETTINGS,
  MODEL_OPTIONS,
  getModelOption,
  getRoleById,
} from './data/roles';
import {
  Attachment,
  ChatMessage,
  ContextModule,
  Conversation,
  ModelId,
  ProviderStatus,
  RoleId,
  StudioSettings,
  VisualMode,
} from './types';
import { MarkdownRenderer } from './components/MarkdownRenderer';
import { IntelligencePanel } from './components/IntelligencePanel';
import { NeuralCanvas } from './components/NeuralCanvas';
import { ModelSelector } from './components/ModelSelector';
import { RoleSelector, ThreadSelector } from './components/WorkspaceMenus';

const STORAGE_KEY = 'orbital_conversations_v7';
const SETTINGS_KEY = 'orbital_settings_v7';
const MODULES_KEY = 'orbital_modules_v7';

interface ExecutionLogEntry {
  id: string;
  time: string;
  agent: string;
  color: string;
  action: string;
  detail: string;
  metric: string;
}

const LOG_TEMPLATES: Omit<ExecutionLogEntry, 'id' | 'time'>[] = [
  { agent: '[ag-001]', color: '#22D3EE', action: 'explore', detail: 'grep src/**/*.ts index', metric: 'haiku' },
  { agent: '[ag-002]', color: '#10B981', action: 'plan', detail: 'read 16 files · vector_db', metric: 'haiku' },
  { agent: '[score_head]', color: '#EC4899', action: 'gate', detail: 'viral_fit pass · semantic invariant', metric: 'PASS' },
  { agent: '[ag-003]', color: '#F59E0B', action: 'general', detail: 'test api/v2 endpoints · zero drift', metric: 'sonnet' },
  { agent: '[kb_index]', color: '#A855F7', action: 'sync', detail: 'CLAUDE.md + architect.rules loaded', metric: '4/4' },
  { agent: '[ag-004]', color: '#38BDF8', action: 'review', detail: 'diff auth.ts +0412 -0188 verified', metric: 'opus' },
  { agent: '[deploy]', color: '#F43F5E', action: 'stream', detail: 'sse edge channel nominal', metric: '$0.42' },
];

const STAGE_MODES: { id: VisualMode; label: string; color: string; deskTitle: string }[] = [
  { id: 'pipeline', label: 'Pipeline', color: '#22D3EE', deskTitle: 'DECISION PIPELINE' },
  { id: 'vortex', label: 'Vortex', color: '#EC4899', deskTitle: 'ORBITAL SIGNAL ENGINE' },
  { id: 'terrain', label: 'Terrain', color: '#E2E8F0', deskTitle: 'CONFIDENCE FIELD · MONO' },
  { id: 'brain', label: 'Brain', color: '#F59E0B', deskTitle: 'CLAUDE CODE // SECOND BRAIN' },
  { id: 'neural', label: 'Neural', color: '#A855F7', deskTitle: 'TASTE MODEL // 4-LANE' },
  { id: 'skillgraph', label: 'Swarms', color: '#F43F5E', deskTitle: 'ENGINEERING // FOR SWARMS' },
  { id: 'ember', label: 'Ember', color: '#F97316', deskTitle: 'LEAF-03 // AGENT SWARMS' },
];

const EXTRA_STAGE_META: { id: VisualMode; label: string; color: string; deskTitle: string }[] = [
  { id: 'gyroid', label: 'Gyroid', color: '#22D3EE', deskTitle: 'GYROID // ZERO SURFACE' },
  { id: 'hyperboloid', label: 'Manifold', color: '#EC4899', deskTitle: 'CONTEXT // RULED MANIFOLD' },
  { id: 'hopf', label: 'Hopf', color: '#A855F7', deskTitle: 'SPACE // HOPF FIBRATION' },
];

const ALL_STAGE_MODES = [...STAGE_MODES, ...EXTRA_STAGE_META];

function cleanClientError(raw: string): string {
  let cur = raw.trim();
  for (let i = 0; i < 3; i++) {
    if (cur.startsWith('{')) {
      try {
        const parsed = JSON.parse(cur) as { error?: { message?: string }; message?: string };
        const next = parsed?.error?.message || parsed?.message;
        if (typeof next === 'string' && next.trim()) {
          cur = next.trim();
          continue;
        }
      } catch {
        break;
      }
    }
    break;
  }
  if (/503|UNAVAILABLE|high demand/i.test(cur)) {
    return 'Model is temporarily under high demand. Click Retry to route automatically.';
  }
  return cur;
}

function createConversation(
  roleId: RoleId = 'general',
  model: ModelId = 'gemini-4-hydrogen'
): Conversation {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    title: 'New Session',
    roleId,
    model,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function App() {
  const [settings, setSettings] = useState<StudioSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const merged: StudioSettings = {
          ...DEFAULT_STUDIO_SETTINGS,
          ...(parsed as Partial<StudioSettings>),
        };
        if (parsed.visualMode === 'orbital') {
          merged.visualMode = 'pipeline';
        }
        return merged;
      }
    } catch {
      // Ignore
    }
    return DEFAULT_STUDIO_SETTINGS;
  });

  const [contextModules, setContextModules] = useState<ContextModule[]>(() => {
    try {
      const raw = localStorage.getItem(MODULES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ContextModule[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore
    }
    return DEFAULT_CONTEXT_MODULES;
  });

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Conversation[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore
    }
    return [createConversation()];
  });

  const [providerStatus, setProviderStatus] = useState<ProviderStatus>({
    gemini: true,
    openai: false,
    anthropic: false,
  });

  const [activeId, setActiveId] = useState<string>(() => conversations[0]?.id || '');
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isMobileRailOpen, setIsMobileRailOpen] = useState(false);
  const [isRightOpen, setIsRightOpen] = useState(false);
  const [rightTab, setRightTab] = useState<'intelligence' | 'customize'>('customize');
  const [intelDraft, setIntelDraft] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [panelView, setPanelView] = useState<'auto' | 'log' | 'chat'>('auto');
  const [telemetryTick, setTelemetryTick] = useState(0);
  const [liveLogs, setLiveLogs] = useState<ExecutionLogEntry[]>(() => {
    const now = Date.now();
    return LOG_TEMPLATES.map((tpl, i) => ({
      ...tpl,
      id: `init-${i}`,
      time: formatTime(now - (LOG_TEMPLATES.length - i) * 900),
    }));
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeId) || conversations[0];
  const activeRole = getRoleById(activeConversation.roleId);
  const activeModelMeta = getModelOption(activeConversation.model);
  const palette = ACCENT_PALETTES[settings.accent];
  const activeModeMeta =
    ALL_STAGE_MODES.find((m) => m.id === settings.visualMode) || STAGE_MODES[0];

  const appendLiveLog = (
    agent: string,
    color: string,
    action: string,
    detail: string,
    metric: string
  ) => {
    setLiveLogs((prev) => [
      ...prev.slice(-22),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        time: formatTime(Date.now()),
        agent,
        color,
        action,
        detail,
        metric,
      },
    ]);
  };

  useEffect(() => {
    const interval = window.setInterval(
      () => {
        setTelemetryTick((prev) => {
          const next = (prev + 1) % 10000;
          const tpl = LOG_TEMPLATES[next % LOG_TEMPLATES.length];
          const jitterMs = isStreaming ? 18 + (next % 45) : 92 + (next % 140);
          setLiveLogs((logs) => [
            ...logs.slice(-22),
            {
              id: `tick-${next}-${Date.now()}`,
              time: formatTime(Date.now()),
              agent: tpl.agent,
              color: tpl.color,
              action: tpl.action,
              detail: isStreaming
                ? `${activeModelMeta.shortLabel.toLowerCase()} · ${tpl.detail}`
                : tpl.detail,
              metric: tpl.metric.endsWith('ms') ? `${jitterMs}ms` : tpl.metric,
            },
          ]);
          return next;
        });
      },
      isStreaming ? 160 : 340
    );
    return () => clearInterval(interval);
  }, [isStreaming, activeModelMeta.shortLabel]);

  useEffect(() => {
    const el = logContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [liveLogs.length]);

  useEffect(() => {
    fetch('/api/providers')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ProviderStatus | null) => {
        if (data) setProviderStatus(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(MODULES_KEY, JSON.stringify(contextModules));
    } catch {
      // Ignore
    }
  }, [contextModules]);

  useEffect(() => {
    try {
      const compact = conversations.map((conv) => ({
        ...conv,
        messages: conv.messages.map((m) => ({
          ...m,
          attachments: m.attachments?.map((att) => ({
            ...att,
            dataBase64: att.dataBase64.length > 200000 ? '' : att.dataBase64,
            previewUrl:
              att.previewUrl && att.previewUrl.length > 200000 ? undefined : att.previewUrl,
          })),
        })),
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore
    }
  }, [conversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeConversation.messages.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 80)}px`;
  }, [input]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPanelView('chat');
        textareaRef.current?.focus();
      } else if (e.key === 'Escape') {
        setIsMobileRailOpen(false);
        setIsRightOpen(false);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const updateConversation = (id: string, updater: (conv: Conversation) => Conversation) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? updater(c) : c)));
  };

  const buildEffectiveSystemInstruction = () => {
    const enabledModuleText = contextModules
      .filter((m) => m.enabled)
      .map((m) => `[${m.filename}]: ${m.instruction}`)
      .join('\n');

    return [
      activeRole.systemInstruction,
      enabledModuleText,
      settings.customSystemPrompt.trim(),
    ]
      .filter(Boolean)
      .join('\n\n');
  };

  const handleClearSession = () => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    const fresh = createConversation(activeConversation.roleId, activeConversation.model);
    setConversations((prev) => [fresh, ...prev.filter((c) => c.messages.length > 0).slice(0, 19)]);
    setActiveId(fresh.id);
    setInput('');
    setAttachments([]);
    setPanelView('chat');
    appendLiveLog('[session]', '#22D3EE', 'new', 'fresh operator thread ready', 'INIT');
  };

  const handleSelectThread = (id: string) => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    setActiveId(id);
    setPanelView('chat');
  };

  const handleDeleteThread = (id: string) => {
    if (isStreaming && id === activeId) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (remaining.length === 0) {
        const fresh = createConversation(activeConversation.roleId, activeConversation.model);
        setActiveId(fresh.id);
        return [fresh];
      }
      if (activeId === id) {
        setActiveId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleSelectRole = (roleId: RoleId) => {
    updateConversation(activeConversation.id, (conv) => ({ ...conv, roleId }));
    const roleMeta = getRoleById(roleId);
    appendLiveLog('[persona]', '#A855F7', 'role', `persona -> ${roleMeta.name}`, 'ACTIVE');
  };

  const handleSelectModel = (model: ModelId) => {
    updateConversation(activeConversation.id, (conv) => ({ ...conv, model }));
    appendLiveLog('[router]', '#22D3EE', 'switch', `target lane -> ${model}`, 'READY');
  };

  const handleToggleContextModule = (id: string) => {
    setContextModules((prev) =>
      prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m))
    );
  };

  const processFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files).slice(0, 4);
    const loaded: Attachment[] = [];

    for (const file of fileArray) {
      if (file.size > 10 * 1024 * 1024) continue;
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      const commaIdx = dataUrl.indexOf(',');
      const dataBase64 = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : '';
      const mimeType = file.type || 'text/plain';

      loaded.push({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType,
        size: file.size,
        dataBase64,
        previewUrl: mimeType.startsWith('image/') ? dataUrl : undefined,
      });
    }

    if (loaded.length > 0) {
      setAttachments((prev) => [...prev, ...loaded].slice(0, 4));
    }
  };

  const generateAutoTitle = async (convId: string, promptText: string) => {
    try {
      const response = await fetch('/api/title', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptText }),
      });
      if (!response.ok) return;
      const data = (await response.json()) as { title?: string };
      if (data.title) {
        updateConversation(convId, (c) =>
          c.title === 'New Session' ? { ...c, title: data.title! } : c
        );
      }
    } catch {
      // Ignore
    }
  };

  const streamResponse = async (
    targetConvId: string,
    historyMessages: ChatMessage[],
    model: ModelId,
    systemInstruction: string
  ) => {
    const modelMeta = getModelOption(model);
    const assistantMsgId = crypto.randomUUID();
    const startTime = performance.now();

    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'model',
      content: '',
      createdAt: Date.now(),
      model,
      provider: modelMeta.provider,
    };

    updateConversation(targetConvId, (conv) => ({
      ...conv,
      messages: [...historyMessages, assistantPlaceholder],
      updatedAt: Date.now(),
    }));

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);

    try {
      const payloadMessages = historyMessages.map((m) => ({
        role: m.role,
        content: m.content,
        attachments: m.attachments?.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          dataBase64: a.dataBase64,
        })),
      }));

      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: payloadMessages,
          systemInstruction,
          model,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.error || `Request failed (${response.status})`);
      }

      if (!response.body) {
        throw new Error('Streaming response body unavailable.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const event of events) {
          const lines = event.split('\n');
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const dataStr = line.slice(6).trim();
            if (dataStr === '[DONE]') continue;

            try {
              const parsed = JSON.parse(dataStr) as { text?: string; error?: string };
              if (parsed.error) {
                throw new Error(parsed.error);
              }
              if (parsed.text) {
                updateConversation(targetConvId, (conv) => ({
                  ...conv,
                  updatedAt: Date.now(),
                  messages: conv.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, content: m.content + parsed.text } : m
                  ),
                }));
              }
            } catch (parseErr) {
              if (parseErr instanceof Error && dataStr.startsWith('{')) {
                throw parseErr;
              }
            }
          }
        }
      }

      const elapsed = Math.round(performance.now() - startTime);
      updateConversation(targetConvId, (conv) => ({
        ...conv,
        messages: conv.messages.map((m) =>
          m.id === assistantMsgId ? { ...m, latencyMs: elapsed } : m
        ),
      }));
      appendLiveLog(
        `[${modelMeta.shortLabel.toLowerCase()}]`,
        '#10B981',
        'complete',
        'stream closed cleanly',
        `${elapsed}ms`
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        const rawMsg = err instanceof Error ? err.message : 'Unable to reach AI provider.';
        const message = cleanClientError(rawMsg);
        updateConversation(targetConvId, (conv) => ({
          ...conv,
          messages: conv.messages.map((m) =>
            m.id === assistantMsgId ? { ...m, error: message } : m
          ),
        }));
        appendLiveLog('[gateway]', '#F43F5E', 'alert', message.slice(0, 48), 'RETRY');
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleSendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if ((!text && attachments.length === 0) || isStreaming) return;

    setPanelView('chat');
    const currentConv = activeConversation;
    const isFirstTurn = currentConv.messages.length === 0;

    appendLiveLog(
      '[dispatch]',
      '#22D3EE',
      'prompt',
      `${text.slice(0, 44)}${text.length > 44 ? '…' : ''}`,
      activeModelMeta.shortLabel.toUpperCase()
    );

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      createdAt: Date.now(),
      attachments: attachments.length > 0 ? [...attachments] : undefined,
    };

    const updatedHistory = [...currentConv.messages, userMsg];

    if (overrideText === undefined) {
      setInput('');
      setAttachments([]);
    }

    if (isFirstTurn && text) {
      void generateAutoTitle(currentConv.id, text);
    }

    await streamResponse(
      currentConv.id,
      updatedHistory,
      currentConv.model,
      buildEffectiveSystemInstruction()
    );
  };

  const handleRegenerate = async (assistantMsgId: string) => {
    if (isStreaming) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === assistantMsgId);
    if (idx <= 0) return;

    const priorMessages = activeConversation.messages.slice(0, idx);
    await streamResponse(
      activeConversation.id,
      priorMessages,
      activeConversation.model,
      buildEffectiveSystemInstruction()
    );
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // Ignore
    }
  };

  const handleExportMarkdown = () => {
    if (activeConversation.messages.length === 0) return;
    const lines = [
      `# ${activeConversation.title}`,
      `Model: ${activeModelMeta.label}`,
      '',
      ...activeConversation.messages.map(
        (m) =>
          `### ${m.role === 'user' ? 'Operator' : activeModelMeta.label} (${formatTime(m.createdAt)})\n\n${m.content}\n`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeConversation.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'session'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportHtml = () => {
    const messagesHtml = activeConversation.messages
      .map(
        (m) => `
      <div class="msg">
        <div class="role">${m.role === 'user' ? 'OPERATOR' : activeModelMeta.label.toUpperCase()} · ${formatTime(m.createdAt)}</div>
        <div style="white-space: pre-wrap; font-size: 14px; line-height: 1.6;">${m.content.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
      </div>
    `
      )
      .join('');

    const htmlContent = `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${activeConversation.title} — ${settings.brandTitle}</title>
  <style>
    body { background: #06070a; color: #e2e8f0; font-family: ui-sans-serif, system-ui, sans-serif; margin: 0; padding: 32px; }
    .container { max-width: 800px; margin: 0 auto; }
    h1 { font-size: 24px; color: #fff; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 12px; }
    .msg { margin-bottom: 24px; padding: 16px; border: 1px solid rgba(255,255,255,0.1); background: #080a0e; }
    .role { font-family: monospace; font-size: 11px; color: #22d3ee; margin-bottom: 8px; }
    pre { background: #040507; padding: 12px; overflow-x: auto; font-family: monospace; font-size: 12px; }
    code { font-family: monospace; }
  </style>
</head>
<body>
  <div class="container">
    <h1>${activeConversation.title}</h1>
    <p style="font-family: monospace; font-size: 12px; color: #94a3b8;">Workspace: ${settings.brandTitle} · Model: ${activeModelMeta.label}</p>
    <hr style="border:0; border-top:1px solid rgba(255,255,255,0.1); margin: 20px 0;" />
    ${messagesHtml}
  </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeConversation.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'session'}.html`;
    a.click();
    URL.revokeObjectURL(url);
    appendLiveLog('[export]', '#10B981', 'html', 'exported session to standalone HTML', 'READY');
  };

  const openInspector = (tab: 'intelligence' | 'customize', text?: string) => {
    if (text !== undefined) setIntelDraft(text);
    setRightTab(tab);
    setIsRightOpen(true);
  };

  const totalChars = activeConversation.messages.reduce((acc, m) => acc + m.content.length, 0);
  const estTokens = Math.round(totalChars / 4);
  const costStr = ((estTokens / 1000) * 0.015 + 0.42).toFixed(2);
  const latencies = activeConversation.messages
    .filter((m) => m.role === 'model' && typeof m.latencyMs === 'number')
    .map((m) => m.latencyMs as number);
  const lastLatency = latencies.length > 0 ? latencies[latencies.length - 1] : null;
  const avgLatency =
    latencies.length > 0
      ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
      : 0;
  const loadedModuleNames = contextModules.filter((m) => m.enabled).map((m) => m.filename);

  const matrixCells = Array.from({ length: 49 }, (_, idx) => {
    const msg = activeConversation.messages[idx % Math.max(1, activeConversation.messages.length)];
    if (!msg) return ((idx * 17 + telemetryTick) % 10) / 10;
    const val = ((msg.content.length * (idx + 5)) % 100) / 100;
    return isStreaming ? Math.max(0.28, val) : Math.max(0.18, val * 0.9);
  });

  const gaugeRatio = isStreaming
    ? 0.93
    : latencies.length > 0
      ? Math.min(0.96, Math.max(0.32, 1 - avgLatency / 5000))
      : 0.91;

  const modeAccentHex = activeModeMeta.color || palette.hex;

  const renderRuleButtons = (accentColor = modeAccentHex) => (
    <div className="flex items-center gap-1 overflow-x-auto">
      {contextModules.map((mod) => (
        <button
          key={mod.id}
          type="button"
          onClick={() => handleToggleContextModule(mod.id)}
          className={`px-1.5 py-0.5 font-mono text-[8.5px] transition-colors cursor-pointer whitespace-nowrap border ${
            mod.enabled
              ? 'bg-white/[0.06] text-white'
              : 'border-transparent text-slate-500 hover:text-slate-300'
          }`}
          style={mod.enabled ? { borderColor: `${accentColor}55`, color: accentColor } : undefined}
        >
          {mod.filename}
        </button>
      ))}
    </div>
  );

  const renderDispatchCode = (
    filename: string,
    accentColor: string,
    monochrome = false
  ) => {
    const rows = [
      { kw: 'from', body: 'swarm import route, verify, gate', c: monochrome ? '#FFFFFF' : '#EC4899' },
      { kw: 'const', body: `lane = select("${activeConversation.model}")`, c: monochrome ? '#E2E8F0' : '#22D3EE' },
      { kw: 'const', body: `rules = [${loadedModuleNames.slice(0, 2).join(', ') || 'base'}]`, c: monochrome ? '#CBD5E1' : '#10B981' },
      { kw: 'fit =', body: 'await score_head.eval(context)', c: monochrome ? '#FFFFFF' : '#F59E0B' },
      { kw: 'await', body: 'vector_db.recall(top_k=8)', c: monochrome ? '#94A3B8' : '#A855F7' },
      { kw: 'return', body: "run('hello', step, ctr)", c: monochrome ? '#FFFFFF' : accentColor },
    ];
    return (
      <div className="flex flex-col justify-between h-full font-mono text-[10px] overflow-hidden">
        <div className="space-y-0.5">
          <div className="flex items-center justify-between text-[9px] text-slate-500 border-b border-white/[0.06] pb-1 mb-1">
            <span className="font-semibold" style={{ color: accentColor }}>
              {filename}
            </span>
            <span className="tabular-nums" style={{ color: monochrome ? '#E2E8F0' : '#10B981' }}>
              LN {(telemetryTick % 6) + 1} · ACTIVE
            </span>
          </div>
          {rows.map((row, idx) => {
            const activeLine = telemetryTick % 6 === idx;
            return (
              <div
                key={idx}
                className={`flex items-center gap-2 px-1.5 py-[2px] whitespace-nowrap truncate ${
                  activeLine ? 'text-white' : 'text-slate-400'
                }`}
                style={
                  activeLine
                    ? { backgroundColor: monochrome ? 'rgba(255,255,255,0.14)' : `${accentColor}22` }
                    : undefined
                }
              >
                <span className="text-slate-600 tabular-nums w-3 shrink-0">{idx + 1}</span>
                <span style={{ color: row.c }} className="font-semibold shrink-0">
                  {row.kw}
                </span>
                <span className="truncate">{row.body}</span>
              </div>
            );
          })}
        </div>
        <div className="pt-1.5 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[9px]">
          <span className="text-slate-500 shrink-0">RULES:</span>
          {renderRuleButtons(accentColor)}
        </div>
      </div>
    );
  };

  const renderPromptComposer = (accentColor = modeAccentHex, placeholderPrefix = 'Message') => {
    const canSend = Boolean(input.trim() || attachments.length > 0);
    return (
      <div
        className="px-3 py-2 border-t bg-[#030508] shrink-0 z-20"
        style={{ borderTopColor: `${accentColor}45` }}
      >
        {attachments.length > 0 && (
          <div className="pb-1.5 flex flex-wrap gap-1.5">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 border border-white/15 bg-black font-mono text-[9.5px]"
              >
                <span className="truncate max-w-[90px] text-slate-200">{att.name}</span>
                <span className="text-slate-500 tabular-nums">{formatBytes(att.size)}</span>
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                  className="text-slate-500 hover:text-white cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div
          className="flex items-center gap-2 border bg-[#06090F] px-2.5 py-1.5 transition-colors"
          style={{ borderColor: `${accentColor}55` }}
        >
          <span className="font-mono text-xs font-bold shrink-0" style={{ color: accentColor }}>
            &gt;
          </span>
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onFocus={() => {
              if (panelView === 'auto') setPanelView('chat');
            }}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSendMessage();
              }
            }}
            placeholder={`${placeholderPrefix} ${activeModelMeta.shortLabel} — type a prompt and press Enter to chat...`}
            className="flex-1 bg-transparent font-mono text-xs text-white placeholder:text-slate-400 focus:outline-none resize-none max-h-[80px] py-0.5"
          />
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.txt,.md,.json,.csv,.ts,.tsx,.js,.py,.html,.css,.pdf"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void processFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach file"
            title="Attach file or image"
            className="p-1 text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <Paperclip className="w-3.5 h-3.5" />
          </button>
          {isStreaming ? (
            <button
              type="button"
              onClick={() => abortControllerRef.current?.abort()}
              aria-label="Stop generating"
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-white text-black font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Square className="w-2.5 h-2.5 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleSendMessage()}
              disabled={!canSend}
              aria-label="Send message"
              className="inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-black disabled:bg-white/10 disabled:text-slate-500 cursor-pointer shrink-0 whitespace-nowrap transition-colors"
              style={canSend ? { backgroundColor: accentColor } : undefined}
            >
              <span>Send</span>
              <ArrowUp className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderLiveStreamPanel = (
    headerLabel = 'LIVE_LOG // EXECUTION_STREAM',
    accentColor = modeAccentHex,
    _showInlineComposer = false,
    monochrome = false
  ) => {
    const showChatView =
      panelView === 'chat' || (panelView === 'auto' && activeConversation.messages.length > 0);
    return (
      <div className="flex flex-col h-full min-h-0 bg-[#010203]">
        <div className="h-7 px-3 border-b border-white/[0.07] flex items-center justify-between gap-2 font-mono text-[9.5px] shrink-0">
          <span className="flex items-center gap-2 text-slate-300 truncate min-w-0">
            <span style={{ color: accentColor }}>▶</span>
            <span className="truncate">
              {showChatView
                ? activeConversation.messages.length === 0
                  ? `CHAT // ${activeModelMeta.shortLabel.toUpperCase()}`
                  : activeConversation.title
                : headerLabel}
            </span>
          </span>
          <div className="flex items-center gap-2 text-slate-500 shrink-0">
            <div className="flex items-center border border-white/[0.12] bg-black">
              <button
                type="button"
                onClick={() => setPanelView('chat')}
                className={`px-1.5 py-0.5 text-[9px] font-mono uppercase cursor-pointer whitespace-nowrap ${
                  showChatView ? 'text-black font-bold' : 'text-slate-400 hover:text-white'
                }`}
                style={showChatView ? { backgroundColor: accentColor } : undefined}
              >
                Chat{activeConversation.messages.length > 0 ? ` (${activeConversation.messages.length})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setPanelView('log')}
                className={`px-1.5 py-0.5 text-[9px] font-mono uppercase cursor-pointer whitespace-nowrap ${
                  !showChatView ? 'bg-white/15 text-white font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Logs
              </button>
            </div>
            {activeConversation.messages.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span className="hidden sm:inline">Export</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearSession}
                  className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span className="hidden sm:inline">New</span>
                </button>
              </>
            )}
            <span
              className="tabular-nums telemetry-glitch-metric"
              style={{ color: accentColor }}
            >
              {isStreaming ? 'STREAM' : `STEP ${(10 + telemetryTick).toString().padStart(3, '0')}`}
            </span>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {!showChatView ? (
            <div
              ref={logContainerRef}
              className="flex-1 overflow-y-auto px-3 py-2 space-y-1 telemetry-scanlines font-mono text-[10.5px]"
            >
              {liveLogs.slice(-10).map((entry, idx, slice) => {
                const isNewest = idx === slice.length - 1;
                const entryColor = monochrome ? '#E2E8F0' : entry.color;
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between gap-2 leading-snug whitespace-nowrap ${
                      isNewest ? 'telemetry-glitch-active' : 'telemetry-glitch-entry'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 truncate">
                      <span className="text-slate-600 tabular-nums shrink-0">{entry.time}</span>
                      <span className="font-semibold shrink-0" style={{ color: entryColor }}>
                        {entry.agent}
                      </span>
                      <span className="text-slate-400 shrink-0">{entry.action}</span>
                      <span className="text-slate-200 truncate">{entry.detail}</span>
                    </div>
                    <span
                      className={`tabular-nums text-[9.5px] font-semibold shrink-0 ${
                        isNewest ? 'telemetry-glitch-metric' : ''
                      }`}
                      style={{ color: entryColor }}
                    >
                      {entry.metric}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : activeConversation.messages.length === 0 ? (
            <div className="flex-1 overflow-y-auto px-3 py-2.5 flex flex-col justify-between gap-2">
              <div className="space-y-2">
                <div className="font-mono text-[10.5px] text-slate-300 flex items-center justify-between">
                  <span>
                    Ready with <strong className="text-white">{activeModelMeta.label}</strong>
                  </span>
                  <span className="text-[9.5px] text-slate-500">{activeRole.name}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {activeRole.starters.map((st) => (
                    <button
                      key={st.title}
                      type="button"
                      onClick={() => void handleSendMessage(st.prompt)}
                      className="text-left border border-white/[0.1] hover:border-white/30 bg-[#05080E] px-2.5 py-1.5 transition-colors cursor-pointer"
                    >
                      <div className="font-mono text-[10px] font-semibold truncate" style={{ color: accentColor }}>
                        {st.title}
                      </div>
                      <div className="font-mono text-[9.5px] text-slate-400 truncate">
                        {st.prompt}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="font-mono text-[9.5px] text-slate-500">
                Type your message in the chat bar below or click any prompt above to start.
              </div>
            </div>
          ) : (
          <>
            <div className="flex-1 overflow-y-auto px-3 py-2 space-y-3">
              {activeConversation.messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const isLastModel = !isUser && idx === activeConversation.messages.length - 1;
                const msgModel = msg.model ? getModelOption(msg.model) : activeModelMeta;

                if (isUser) {
                  return (
                    <div key={msg.id} className="font-mono text-[11.5px] text-white space-y-1">
                      <div className="flex items-center gap-2">
                        <span style={{ color: accentColor }}>&gt;</span>
                        <span className="whitespace-pre-wrap">{msg.content}</span>
                      </div>
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pl-4">
                          {msg.attachments.map((att) =>
                            att.previewUrl ? (
                              <img
                                key={att.id}
                                src={att.previewUrl}
                                alt={att.name}
                                referrerPolicy="no-referrer"
                                className="max-h-24 border border-white/15 object-cover"
                              />
                            ) : (
                              <span
                                key={att.id}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 border border-white/10 font-mono text-[10px] text-slate-300"
                              >
                                <FileCode className="w-3 h-3" />
                                {att.name}
                              </span>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="space-y-1 border-t border-white/[0.06] pt-2">
                    <div className="flex items-center justify-between font-mono text-[9.5px] text-slate-500">
                      <span className="text-slate-300">{msgModel.shortLabel}</span>
                      <div className="flex items-center gap-2">
                        {typeof msg.latencyMs === 'number' && (
                          <span className="tabular-nums text-emerald-400">{msg.latencyMs} ms</span>
                        )}
                        {msg.content && (!isStreaming || !isLastModel) && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleCopyMessage(msg.id, msg.content)}
                              className="inline-flex items-center gap-0.5 hover:text-white cursor-pointer"
                            >
                              {copiedMsgId === msg.id ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openInspector('intelligence', msg.content)}
                              className="inline-flex items-center gap-0.5 hover:text-white cursor-pointer"
                              title="Analyze response"
                            >
                              <FileText className="w-3 h-3" />
                            </button>
                            {isLastModel && (
                              <button
                                type="button"
                                onClick={() => void handleRegenerate(msg.id)}
                                className="inline-flex items-center gap-0.5 hover:text-white cursor-pointer"
                                title="Regenerate"
                              >
                                <RefreshCw className="w-3 h-3" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {msg.error ? (
                      <div className="border border-red-500/40 bg-red-950/30 px-2.5 py-1.5 flex items-center justify-between gap-2 font-mono text-[11px] text-red-300">
                        <span>{cleanClientError(msg.error)}</span>
                        <button
                          type="button"
                          onClick={() => void handleRegenerate(msg.id)}
                          className="px-2 py-0.5 border border-red-400/40 text-[10px] hover:bg-red-500/20 cursor-pointer shrink-0"
                        >
                          Retry
                        </button>
                      </div>
                    ) : msg.content ? (
                      <div>
                        <MarkdownRenderer content={msg.content} fontSize={settings.fontSize} />
                        {isStreaming && isLastModel && (
                          <span
                            aria-hidden="true"
                            className="inline-block w-1.5 h-3.5 align-middle ml-1 animate-pulse"
                            style={{ backgroundColor: accentColor }}
                          />
                        )}
                      </div>
                    ) : (
                      <div className="font-mono text-[11px] text-slate-400">Streaming...</div>
                    )}
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <div className="px-3 py-1 border-t border-white/[0.06] bg-[#000000] telemetry-scanlines font-mono text-[9.5px] shrink-0">
              {liveLogs.slice(-1).map((latest) => {
                const latestCol = monochrome ? '#E2E8F0' : latest.color;
                return (
                  <div
                    key={latest.id}
                    className="flex items-center justify-between gap-2 telemetry-glitch-active whitespace-nowrap"
                  >
                    <span className="truncate">
                      <span className="font-semibold mr-1.5" style={{ color: latestCol }}>
                        {latest.agent}
                      </span>
                      <span className="text-slate-400 mr-1.5">{latest.action}</span>
                      <span className="text-slate-300">{latest.detail}</span>
                    </span>
                    <span
                      className="tabular-nums telemetry-glitch-metric shrink-0"
                      style={{ color: latestCol }}
                    >
                      {latest.metric}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
          )}
        </div>
      </div>
    );
  };

  const stageElement = (
    <NeuralCanvas
      mode={settings.visualMode}
      accent={settings.accent}
      density={settings.particleDensity}
      lightTheme={settings.lightTheme}
      showGrid={settings.showGrid}
      isStreaming={isStreaming}
      activeModelLabel={activeModelMeta.shortLabel}
      activeContextLabels={loadedModuleNames}
      title={activeConversation.title}
      roleName={activeRole.name}
    />
  );

  const leftSparkPoints = Array.from({ length: 16 }, (_, i) => {
    const x = i * 11;
    const y = 22 - (Math.sin(i * 0.65 + telemetryTick * 0.3) * 8 + 9);
    return `${x},${y.toFixed(1)}`;
  }).join(' ');

  const latestAssistantText = [...activeConversation.messages]
    .reverse()
    .find((m) => m.role === 'model' && m.content)?.content;

  const isCompactSplit = settings.canvasSplit === 'compact';

  const renderModeWorkspace = () => {
    const mode = settings.visualMode;

    if (settings.canvasSplit === 'backdrop') {
      return (
        <div className="flex-1 min-h-0 relative overflow-hidden">
          <div className="absolute inset-0">{stageElement}</div>
          <section className="absolute inset-x-0 bottom-0 h-[44%] min-h-[195px] border-t border-white/[0.14] bg-black/84 backdrop-blur-[6px] z-20 flex flex-col overflow-hidden">
            {renderLiveStreamPanel(`${activeModeMeta.deskTitle} // BACKDROP_STREAM`, modeAccentHex)}
          </section>
        </div>
      );
    }

    // FRAME 00:08 — LEAF-03 AGENT SWARMS (Left Full-Height Sidebar + Right Split)
    if (mode === 'ember') {
      return (
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <aside className="hidden lg:flex w-[265px] shrink-0 border-r border-white/[0.08] bg-[#010202] flex-col justify-between p-3">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="border border-lime-400 bg-lime-400/15 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-lime-300">
                  LEAF-03
                </span>
                <span className="font-mono text-[9px] text-slate-500 tabular-nums">
                  STEP {120 + telemetryTick}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[9px] text-slate-500 border-b border-white/[0.06] pb-1">
                  <span>agents on line</span>
                  <span className="text-lime-400">haiku / opus</span>
                </div>
                {MODEL_OPTIONS.map((m, idx) => {
                  const active = m.id === activeConversation.model;
                  const pct = active
                    ? 86 + (telemetryTick % 12)
                    : Math.max(22, 74 - idx * 8 + ((telemetryTick + idx) % 10));
                  const barCol = idx % 3 === 1 ? '#F43F5E' : '#84CC16';
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSelectModel(m.id)}
                      className="w-full text-left font-mono text-[9.5px] py-0.5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className={active ? 'text-white font-semibold' : 'text-slate-400'}>
                          {m.shortLabel}
                        </span>
                        <span className="tabular-nums text-[8.5px]" style={{ color: barCol }}>
                          {pct}%
                        </span>
                      </div>
                      <div className="h-[3px] w-full bg-white/[0.06]">
                        <div className="h-full" style={{ width: `${pct}%`, backgroundColor: barCol }} />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-white/[0.06] space-y-0.5">
                <div className="font-mono text-2xl font-bold text-white tabular-nums">$3.63</div>
                <div className="font-mono text-[11px] font-semibold text-lime-400">14x cheaper</div>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-white/[0.06]">
              <div className="flex items-center justify-between font-mono text-[9px] text-slate-500">
                <span>files / progress</span>
                <span className="tabular-nums text-lime-400">18/20</span>
              </div>
              <div className="space-y-1">
                {['#84CC16', '#22C55E', '#FACC15', '#F97316', '#F43F5E'].map((hex, i) => {
                  const w = Math.max(28, 92 - i * 13 + ((telemetryTick + i * 3) % 8));
                  return (
                    <div key={hex} className="h-1.5 w-full bg-white/[0.05]">
                      <div className="h-full" style={{ width: `${Math.min(100, w)}%`, backgroundColor: hex }} />
                    </div>
                  );
                })}
              </div>
              <div className="pt-1">{renderRuleButtons('#84CC16')}</div>
            </div>
          </aside>

          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            <section
              className={`relative w-full overflow-hidden border-b border-white/[0.08] ${
                isCompactSplit ? 'h-[175px] sm:h-[210px] shrink-0' : 'flex-[1.2] min-h-[180px]'
              }`}
            >
              {stageElement}
            </section>
            <section className="flex-1 min-h-[155px] grid grid-cols-1 xl:grid-cols-12 bg-[#020304] overflow-hidden">
              <div className="hidden xl:flex xl:col-span-5 border-r border-white/[0.08] p-2.5">
                {renderDispatchCode("return run('hello', step, ctr)", '#F97316')}
              </div>
              <div className="col-span-1 xl:col-span-7 flex flex-col min-h-0 overflow-hidden">
                {renderLiveStreamPanel('SWARM // EXECUTION_LOG', '#F97316')}
              </div>
            </section>
          </div>
        </div>
      );
    }

    // FRAME 00:02 — VORTEX (3-Column Upper Frame + 50/50 Lower Code/Live_Log + Giant 5-KPI Bar)
    if (mode === 'vortex') {
      return (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <section
            className={`flex border-b border-white/[0.08] overflow-hidden ${
              isCompactSplit ? 'h-[175px] sm:h-[210px] shrink-0' : 'flex-[1.52] min-h-[175px]'
            }`}
          >
            <aside className="hidden xl:flex flex-col justify-between w-[225px] shrink-0 border-r border-white/[0.08] bg-[#010103] p-2.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between font-mono text-[9px] text-slate-400 border-b border-white/[0.06] pb-1">
                  <span>CONFIDENCE</span>
                  <span className="text-pink-400 tabular-nums">0.16{(telemetryTick % 8) + 1}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono text-[9px]">
                  <div className="border border-white/[0.06] bg-black/50 p-1.5">
                    <div className="text-slate-500">HIT RATIO</div>
                    <div className="text-white font-semibold tabular-nums">94.8%</div>
                  </div>
                  <div className="border border-white/[0.06] bg-black/50 p-1.5">
                    <div className="text-slate-500">SPREAD</div>
                    <div className="text-pink-400 font-semibold tabular-nums">0.089</div>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[9px] text-slate-500">
                  <span>CONTEXT</span>
                  <span className="text-fuchsia-300 tabular-nums">14.5k</span>
                </div>
                <div className="font-mono text-2xl font-bold text-white tabular-nums">4.1%</div>
                <svg viewBox="0 0 165 36" className="w-full h-9 overflow-visible">
                  <polygon
                    points={`0,36 ${leftSparkPoints} 165,36`}
                    fill="#EC4899"
                    fillOpacity={0.28}
                  />
                  <polyline fill="none" stroke="#F472B6" strokeWidth="1.3" points={leftSparkPoints} />
                </svg>
                <div className="h-7 flex items-end gap-[2px]">
                  {Array.from({ length: 18 }, (_, i) => {
                    const h = 25 + ((i * 29 + telemetryTick * 7) % 72);
                    return (
                      <div
                        key={i}
                        className="flex-1 bg-pink-500/80"
                        style={{ height: `${h}%` }}
                      />
                    );
                  })}
                </div>
              </div>
            </aside>

            <div className="flex-1 min-w-0 relative">{stageElement}</div>

            <aside className="hidden xl:flex flex-col justify-between w-[225px] shrink-0 border-l border-white/[0.08] bg-[#010103] p-2.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[9px] text-slate-400 border-b border-white/[0.06] pb-1">
                  <span>EVIDENCE MATRIX</span>
                  <span className="text-pink-400 tabular-nums">49/49</span>
                </div>
                <div className="grid grid-cols-7 gap-[2px]">
                  {matrixCells.map((val, idx) => {
                    const magentaHues = ['#EC4899', '#F472B6', '#C084FC', '#E879F9', '#FFFFFF'];
                    const col = magentaHues[(idx + Math.floor(telemetryTick / 2)) % magentaHues.length];
                    return (
                      <div
                        key={idx}
                        className="h-3 transition-opacity duration-300"
                        style={{
                          backgroundColor: col,
                          opacity: Math.max(0.22, Math.min(1, val + 0.15)),
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center justify-between font-mono text-[9px] text-slate-400">
                  <span>DROPOFFS</span>
                  <span className="text-cyan-300 tabular-nums">-0.0{(telemetryTick % 5) + 2}</span>
                </div>
                <svg viewBox="0 0 180 28" className="w-full h-7 overflow-visible">
                  <polygon
                    points={`0,28 ${Array.from({ length: 18 }, (_, i) => {
                      const x = i * 10.5;
                      const y = 24 - Math.exp(-i * 0.14) * 18 - Math.sin(i + telemetryTick * 0.4) * 2.2;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    }).join(' ')} 180,28`}
                    fill="#22D3EE"
                    fillOpacity={0.18}
                  />
                  <polyline
                    fill="none"
                    stroke="#22D3EE"
                    strokeWidth="1.2"
                    points={Array.from({ length: 18 }, (_, i) => {
                      const x = i * 10.5;
                      const y = 24 - Math.exp(-i * 0.14) * 18 - Math.sin(i + telemetryTick * 0.4) * 2.2;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    }).join(' ')}
                  />
                </svg>
              </div>

              <div className="space-y-1 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center justify-between font-mono text-[9px] text-slate-500">
                  <span>RISK GAUGE</span>
                  <span className="text-emerald-400">LOW</span>
                </div>
                <div className="flex items-center justify-between">
                  <svg viewBox="0 0 110 58" className="w-24 h-12 overflow-visible">
                    <path
                      d="M 10 52 A 44 44 0 0 1 100 52"
                      fill="none"
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="5"
                    />
                    <path
                      d="M 10 52 A 44 44 0 0 1 88 26"
                      fill="none"
                      stroke="#F472B6"
                      strokeWidth="5"
                    />
                    <circle cx="55" cy="52" r="2.5" fill="#FFFFFF" />
                  </svg>
                  <span className="font-mono text-base font-bold tabular-nums text-white">
                    {Math.round(gaugeRatio * 100)}%
                  </span>
                </div>
              </div>
            </aside>
          </section>

          <section className="flex-1 min-h-[150px] grid grid-cols-1 lg:grid-cols-12 bg-[#020305] overflow-hidden">
            <div className="hidden lg:flex lg:col-span-6 border-r border-white/[0.08] p-2.5">
              {renderDispatchCode('from jev import score_head, eval, gate', '#22D3EE')}
            </div>
            <div className="col-span-1 lg:col-span-6 flex flex-col min-h-0">
              {renderLiveStreamPanel('LIVE_LOG // SIGNAL_TRACE', '#EC4899', true)}
            </div>
          </section>

          <footer className="h-9 px-4 border-t border-white/[0.08] bg-[#000000] flex items-center justify-between gap-4 font-mono shrink-0 overflow-x-auto">
            <div className="flex items-baseline gap-2 whitespace-nowrap">
              <span className="text-sm font-bold text-white tabular-nums">
                0.16{(telemetryTick % 8) + 1}
              </span>
              <span className="text-[9px] text-slate-500">SPARSITY</span>
            </div>
            <div className="flex items-baseline gap-2 whitespace-nowrap">
              <span className="text-sm font-bold text-white tabular-nums">
                {Math.round(gaugeRatio * 100)}.{(telemetryTick * 3) % 10}%
              </span>
              <span className="text-[9px] text-slate-500">GATE PASS</span>
            </div>
            <div className="flex items-baseline gap-2 whitespace-nowrap">
              <span className="text-sm font-bold text-white tabular-nums">
                {lastLatency ?? 256 + (telemetryTick % 12)} ms
              </span>
              <span className="text-[9px] text-slate-500">LATENCY</span>
            </div>
            <div className="flex items-baseline gap-2 whitespace-nowrap">
              <span className="text-sm font-bold text-rose-400 tabular-nums">${costStr}</span>
              <span className="text-[9px] text-slate-500">OUTPUT</span>
            </div>
            <div className="hidden sm:flex items-baseline gap-2 whitespace-nowrap">
              <span className="text-sm font-bold text-emerald-400">LOW</span>
              <span className="text-[9px] text-slate-500">RISK</span>
            </div>
          </footer>
        </div>
      );
    }

    // FRAME 00:00–00:01 — DECISION PIPELINE (Unobstructed 8-Card Fountain Stage + 4-Col Deck)
    if (mode === 'pipeline') {
      return (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <section className="relative flex-[1.55] min-h-[180px] w-full overflow-hidden border-b border-white/[0.08]">
            {stageElement}
          </section>

          <section className="flex-1 min-h-[155px] grid grid-cols-1 lg:grid-cols-12 bg-[#020305] overflow-hidden">
            <div className="hidden lg:flex lg:col-span-2 border-r border-white/[0.08] p-2.5 flex-col justify-between font-mono text-[9.5px]">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[9px] text-slate-500 border-b border-white/[0.06] pb-1">
                  <span>STREAM</span>
                  <span className="text-cyan-400 tabular-nums">4.1s</span>
                </div>
                {[
                  ['scheduled', '09:30', '#22D3EE'],
                  ['events', '142/s', '#10B981'],
                  ['queued', '08', '#F59E0B'],
                  ['verified', '100%', '#EC4899'],
                ].map(([k, v, col]) => (
                  <div key={k} className="flex items-center justify-between">
                    <span className="text-slate-400">{k}</span>
                    <span className="tabular-nums font-semibold" style={{ color: col }}>
                      {v}
                    </span>
                  </div>
                ))}
              </div>
              <div className="pt-1.5 border-t border-white/[0.06]">
                <div className="text-[8.5px] text-slate-500 mb-1">RULES</div>
                {renderRuleButtons('#22D3EE')}
              </div>
            </div>

            <div className="hidden lg:flex lg:col-span-3 border-r border-white/[0.08] p-2.5 flex-col justify-between font-mono text-[9.5px]">
              <div className="flex items-center justify-between text-[9px] text-slate-500 border-b border-white/[0.06] pb-1">
                <span>DISPATCH</span>
                <span className="text-emerald-400 tabular-nums">6 workers</span>
              </div>
              <div className="space-y-1.5 my-auto">
                {[
                  ['opus pull', 88, '#10B981'],
                  ['kb.load', 74, '#FACC15'],
                  ['score_head', 94, '#22D3EE'],
                  ['draft', 68, '#EC4899'],
                  ['gate_check', 91, '#A855F7'],
                ].map(([name, val, col], idx) => {
                  const pct = Math.min(100, Number(val) + ((telemetryTick + idx) % 6));
                  return (
                    <div key={String(name)} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[9px]">
                        <span className="text-slate-300">{name}</span>
                        <span className="tabular-nums" style={{ color: String(col) }}>
                          {pct}%
                        </span>
                      </div>
                      <div className="h-1 bg-white/[0.06]">
                        <div
                          className="h-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: String(col) }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="hidden lg:flex lg:col-span-2 border-r border-white/[0.08] p-2.5 flex-col justify-between font-mono text-[9.5px]">
              <div className="flex items-center justify-between text-[9px] text-slate-500 border-b border-white/[0.06] pb-1">
                <span>FORMULAS — LIVE</span>
                <span className="text-amber-400">1/7</span>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[9px]">
                  <span className="text-slate-400">max</span>
                  <span className="text-amber-400 font-bold tabular-nums">100%</span>
                </div>
                <div className="h-2.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500" />
                <div className="pt-1 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">chats</span>
                    <span className="text-white tabular-nums">{450 + (telemetryTick % 12)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">hit rate</span>
                    <span className="text-emerald-400 tabular-nums">94.2%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">tokens</span>
                    <span className="text-cyan-400 tabular-nums">{estTokens.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-span-1 lg:col-span-5 flex flex-col min-h-0 overflow-hidden">
              <div className="px-3 pt-1.5 pb-1 border-b border-white/[0.06] flex items-center justify-between bg-[#030508] shrink-0">
                <span className="font-mono text-[9px] text-slate-500">OUTPUT / HUMAN GATE</span>
                <span className="font-mono text-lg font-bold text-white tabular-nums leading-none">
                  ${activeConversation.messages.length === 0 ? '0' : costStr}
                </span>
              </div>
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                {renderLiveStreamPanel('PIPELINE // EXECUTION_LOG', '#22D3EE')}
              </div>
            </div>
          </section>
        </div>
      );
    }

    // FRAME 00:03 — CONFIDENCE FIELD · MONO (Monochrome Terrain + Convergence Chart + Predictors/Bell Histogram)
    if (mode === 'terrain') {
      return (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="h-7 px-3 border-b border-white/[0.08] bg-[#000000] flex items-center justify-between font-mono text-[10px] shrink-0">
            <span className="text-white font-semibold tracking-wider">/ CONFIDENCE FIELD · MONO</span>
            <div className="flex items-center gap-5 text-slate-300 tabular-nums">
              <span>12 449</span>
              <span>{lastLatency ?? 253.86} ms</span>
              <span>${costStr}</span>
              <span className="text-white font-semibold">0.85</span>
            </div>
          </div>

          <section className="flex-[1.45] min-h-[175px] grid grid-cols-1 xl:grid-cols-12 border-b border-white/[0.08] overflow-hidden">
            <div className="col-span-1 xl:col-span-8 relative">{stageElement}</div>
            <aside className="hidden xl:flex xl:col-span-4 border-l border-white/[0.08] bg-[#010101] p-2.5 flex-col justify-between font-mono text-[9px]">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-slate-400">
                  <span>CONVERGENCE TRACE</span>
                  <span className="text-white tabular-nums">0.85</span>
                </div>
                <svg viewBox="0 0 240 85" className="w-full h-24 border border-white/[0.08] bg-black/70">
                  <line x1="0" y1="22" x2="240" y2="22" stroke="rgba(255,255,255,0.08)" />
                  <line x1="0" y1="44" x2="240" y2="44" stroke="rgba(255,255,255,0.08)" />
                  <line x1="0" y1="66" x2="240" y2="66" stroke="rgba(255,255,255,0.08)" />
                  {[0, 1, 2, 3].map((curveIdx) => (
                    <polyline
                      key={curveIdx}
                      fill="none"
                      stroke={curveIdx === 0 ? '#FFFFFF' : 'rgba(255,255,255,0.45)'}
                      strokeWidth={curveIdx === 0 ? '1.4' : '1'}
                      points={Array.from({ length: 25 }, (_, i) => {
                        const x = i * 10;
                        const y =
                          75 -
                          Math.pow(i / 24, 0.72) * (54 - curveIdx * 8) -
                          Math.sin(i * 0.6 + telemetryTick * 0.3 + curveIdx) * 3;
                        return `${x},${y.toFixed(1)}`;
                      }).join(' ')}
                    />
                  ))}
                </svg>
              </div>
              <div className="space-y-1">
                <div className="text-slate-500">CORPUS BARCODE</div>
                <div className="h-5 flex items-center gap-[2px] border border-white/[0.08] px-1">
                  {Array.from({ length: 42 }, (_, i) => (
                    <div
                      key={i}
                      className="flex-1 bg-white"
                      style={{
                        height: `${30 + ((i * 19 + telemetryTick * 5) % 68)}%`,
                        opacity: i % 5 === 0 ? 0.95 : 0.35,
                      }}
                    />
                  ))}
                </div>
              </div>
            </aside>
          </section>

          <section className="flex-1 min-h-[150px] grid grid-cols-1 lg:grid-cols-12 bg-[#010101] overflow-hidden">
            <div className="hidden lg:flex lg:col-span-4 border-r border-white/[0.08] p-2.5 flex-col justify-between">
              {renderDispatchCode('+ PREDICTORS - 1663', '#FFFFFF', true)}
            </div>
            <div className="col-span-1 lg:col-span-5 border-r border-white/[0.08] flex flex-col min-h-0">
              {renderLiveStreamPanel('MONO // CONFIDENCE_LOG', '#FFFFFF', true, true)}
            </div>
            <div className="hidden lg:flex lg:col-span-3 p-2.5 flex-col justify-between font-mono">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[9px] text-slate-400">
                  <span>LATENCY DIST</span>
                  <span className="text-cyan-300 tabular-nums">{lastLatency ?? 248}ms</span>
                </div>
                <div className="h-11 flex items-end gap-[2px] border-b border-white/[0.08] pb-1">
                  {Array.from({ length: 24 }, (_, i) => {
                    const bell = Math.exp(-Math.pow((i - 11.5) / 5.5, 2));
                    const wave = 0.8 + 0.2 * Math.sin(telemetryTick * 0.3 + i * 0.5);
                    const isPeak = i >= 9 && i <= 14;
                    return (
                      <div
                        key={i}
                        className="flex-1"
                        style={{
                          height: `${Math.round(Math.max(12, bell * wave * 96))}%`,
                          backgroundColor: isPeak ? '#22D3EE' : 'rgba(255,255,255,0.82)',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[8.5px] text-slate-400">
                  <span>CLASSES / BLOCKS</span>
                  <span className="text-pink-300 tabular-nums">12/12</span>
                </div>
                <div className="space-y-1">
                  {[
                    [44, 32, 24],
                    [28, 48, 24],
                  ].map((segs, rIdx) => (
                    <div key={rIdx} className="h-2 flex gap-[2px]">
                      <div style={{ width: `${segs[0]}%` }} className="bg-white/90" />
                      <div style={{ width: `${segs[1]}%` }} className="bg-cyan-400/85" />
                      <div style={{ width: `${segs[2]}%` }} className="bg-pink-500/85" />
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex items-baseline justify-between pt-1 border-t border-white/[0.06]">
                <span className="text-[9px] text-slate-500">TOKENS OUT</span>
                <span className="text-2xl font-bold text-white tabular-nums">{estTokens}</span>
              </div>
            </div>
          </section>
        </div>
      );
    }

    // FRAMES 00:04 & 00:09 — CLAUDE CODE / SECOND BRAIN (Stage + 4 Amber Panels + Matrix Grid)
    if (mode === 'brain') {
      return (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#020100]">
          <section className="relative flex-[1.45] min-h-[180px] w-full overflow-hidden border-b border-amber-400/25">
            {stageElement}
          </section>

          <section className="flex-1 min-h-[155px] grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
            <div className="hidden lg:flex lg:col-span-2 border-r border-amber-400/15 p-2.5 flex-col justify-between font-mono text-[9.5px]">
              <div>
                <div className="text-[8.5px] text-amber-500/80 mb-0.5">01 SESSION COST</div>
                <div className="text-2xl font-bold text-amber-300 tabular-nums">${costStr}</div>
                <div className="mt-1.5 h-1.5 flex gap-[2px]">
                  <div className="w-[46%] bg-amber-400" />
                  <div className="w-[30%] bg-rose-400" />
                  <div className="w-[24%] bg-cyan-400" />
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-[8.5px] text-amber-500/80">CLAUDE.MD // MAP</div>
                {renderRuleButtons('#F59E0B')}
              </div>
            </div>

            <div className="hidden lg:flex lg:col-span-2 border-r border-amber-400/15 p-2.5 flex-col justify-between font-mono text-[9.5px]">
              <div className="space-y-1">
                <div className="text-[8.5px] text-amber-500/80 mb-1">02 LOAD QUEUE</div>
                {['CLAUDE.md', 'memory.md', 'skills/weekly', 'decisions.md'].map((f, i) => (
                  <div key={f} className="flex items-center justify-between text-amber-200/85">
                    <span className="truncate">{f}</span>
                    <span className="text-amber-400 tabular-nums">{12 + i * 4}k</span>
                  </div>
                ))}
              </div>
              <div className="text-[8.5px] text-amber-500/80 tabular-nums">
                MEMORY DIFF · +{42 + (telemetryTick % 14)} nodes
              </div>
            </div>

            <div className="col-span-1 lg:col-span-5 border-r border-amber-400/15 flex flex-col min-h-0">
              {renderLiveStreamPanel('03 FILE INSPECTOR // LIVE_LOG', '#F59E0B', false)}
            </div>

            <div className="hidden lg:flex lg:col-span-3 p-2.5 flex-col justify-between font-mono text-[9px]">
              <div className="flex items-center justify-between text-amber-500/85">
                <span>04 SCANNER // GRAPH INDEX</span>
                <span className="tabular-nums text-amber-300">800 / {120 + (telemetryTick % 9)}</span>
              </div>
              <div className="flex items-center gap-3 my-auto">
                <div className="flex-1 grid grid-cols-10 gap-[2px]">
                  {Array.from({ length: 50 }, (_, idx) => {
                    const active = (idx + telemetryTick) % 5 === 0 || idx % 7 === 0;
                    return (
                      <div
                        key={idx}
                        className="h-2.5"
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
                      strokeDashoffset={32 - (telemetryTick % 8)}
                    />
                  </svg>
                  <span className="absolute font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                    {78 + (telemetryTick % 6)}%
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between text-[8.5px] text-amber-500/75 tabular-nums">
                <span>INDEX LINKS</span>
                <span className="text-amber-300">{142 + (telemetryTick % 6)} synced</span>
              </div>
            </div>
          </section>
        </div>
      );
    }

    // FRAME 00:05 — NEURAL TASTE MODEL (Giant Top 4-KPI Strip + 4 Perspective Blades + Context/Confidence/Prompt)
    if (mode === 'neural') {
      return (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="h-11 px-4 border-b border-white/[0.08] bg-[#010204] grid grid-cols-2 sm:grid-cols-4 gap-4 items-center font-mono shrink-0">
            <div className="flex items-baseline gap-2 border-t border-cyan-400/60 pt-0.5">
              <span className="text-xl font-bold text-white tabular-nums">{197 + estTokens}</span>
              <span className="text-[9px] text-slate-500">TOTAL</span>
            </div>
            <div className="flex items-baseline gap-2 border-t border-pink-500/60 pt-0.5">
              <span className="text-xl font-bold text-cyan-300 tabular-nums">
                ~{lastLatency ?? 256} ms
              </span>
              <span className="text-[9px] text-slate-500">MEDIAN LATENCY</span>
            </div>
            <div className="hidden sm:flex items-baseline gap-2 border-t border-purple-500/60 pt-0.5">
              <span className="text-xl font-bold text-pink-400 tabular-nums">${costStr}</span>
              <span className="text-[9px] text-slate-500">BURN RATE</span>
            </div>
            <div className="hidden sm:flex items-baseline gap-2 border-t border-emerald-400/60 pt-0.5">
              <span className="text-xl font-bold text-emerald-400 tabular-nums">0.92</span>
              <span className="text-[9px] text-slate-500">CONFIDENCE</span>
            </div>
          </div>

          <section className="relative flex-[1.52] min-h-[175px] w-full overflow-hidden border-b border-white/[0.08]">
            {stageElement}
          </section>

          <section className="flex-1 min-h-[150px] grid grid-cols-1 lg:grid-cols-12 bg-[#020305] overflow-hidden">
            <div className="hidden lg:flex lg:col-span-3 border-r border-white/[0.08] p-2.5 flex-col justify-between font-mono text-[9px]">
              <div className="space-y-1">
                <div className="text-slate-500">01 CONTEXT</div>
                {[
                  ['vector', 82, '#22D3EE'],
                  ['rules', 94, '#EC4899'],
                  ['taste', 76, '#A855F7'],
                  ['guard', 98, '#10B981'],
                ].map(([n, w, c]) => (
                  <div key={String(n)} className="flex items-center gap-2">
                    <span className="w-11 text-slate-400">{n}</span>
                    <div className="flex-1 h-1.5 bg-white/[0.06]">
                      <div style={{ width: `${w}%`, backgroundColor: String(c) }} className="h-full" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-1">
                <div className="text-slate-500">02 CONFIDENCE STREAM</div>
                <svg viewBox="0 0 210 34" className="w-full h-9 overflow-visible">
                  <polyline
                    fill="none"
                    stroke="#22D3EE"
                    strokeWidth="1.3"
                    points={Array.from({ length: 22 }, (_, i) => {
                      const x = i * 10;
                      const y = 17 + Math.sin(i * 0.55 + telemetryTick * 0.4) * 11;
                      return `${x},${y.toFixed(1)}`;
                    }).join(' ')}
                  />
                  <polyline
                    fill="none"
                    stroke="#EC4899"
                    strokeWidth="1.3"
                    points={Array.from({ length: 22 }, (_, i) => {
                      const x = i * 10;
                      const y = 17 + Math.cos(i * 0.55 + telemetryTick * 0.4 + 1.1) * 10;
                      return `${x},${y.toFixed(1)}`;
                    }).join(' ')}
                  />
                </svg>
              </div>
            </div>

            <div className="hidden lg:flex lg:col-span-3 border-r border-white/[0.08] p-2.5 flex-col justify-between gap-2">
              <div className="space-y-1 font-mono text-[8.5px]">
                <div className="flex items-center justify-between text-slate-400">
                  <span>03 USE CASES</span>
                  <span className="text-purple-400">4x ACTIVE</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    ['research', '0.94', '#22D3EE'],
                    ['draft', '0.91', '#EC4899'],
                    ['review', '0.96', '#A855F7'],
                    ['deploy', '0.99', '#10B981'],
                  ].map(([k, v, c]) => (
                    <div
                      key={k}
                      className="border border-white/[0.08] bg-black/60 px-1.5 py-0.5 flex items-center justify-between"
                    >
                      <span className="text-slate-300">{k}</span>
                      <span className="tabular-nums font-semibold" style={{ color: c }}>
                        {v}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex-1 min-h-0 flex">
                {renderDispatchCode('start.py // 4-blade dispatch', '#A855F7')}
              </div>
            </div>

            <div className="col-span-1 lg:col-span-6 flex flex-col min-h-0">
              {renderLiveStreamPanel('NEURAL // TASTE_STREAM', '#A855F7', true)}
            </div>
          </section>
        </div>
      );
    }

    // FRAME 00:06 — ENGINEERING // FOR SWARMS (Crimson 3-Hub Tree + Token Usage Heat Grid + $0.038 Transfer Cost)
    if (mode === 'skillgraph') {
      return (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#030102]">
          <section className="relative flex-[1.55] min-h-[175px] w-full overflow-hidden border-b border-rose-500/20">
            {stageElement}
          </section>

          <section className="flex-1 min-h-[150px] grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
            <div className="hidden lg:flex lg:col-span-3 border-r border-rose-500/15 p-2.5 flex-col justify-between font-mono text-[9px]">
              <div className="flex items-center justify-between text-rose-300/80">
                <span>01 TOKEN USAGE</span>
                <span className="tabular-nums text-white">{estTokens} TOK</span>
              </div>
              <div className="grid grid-cols-10 gap-[2px] my-auto">
                {Array.from({ length: 50 }, (_, idx) => {
                  const hot = (idx + telemetryTick) % 4 === 0;
                  const crit = (idx + telemetryTick) % 11 === 0;
                  return (
                    <div
                      key={idx}
                      className="h-3"
                      style={{
                        backgroundColor: crit ? '#FFFFFF' : hot ? '#F43F5E' : '#4C0519',
                        opacity: crit ? 0.95 : hot ? 0.85 : 0.45,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="hidden lg:flex lg:col-span-2 border-r border-rose-500/15 p-2.5 flex-col justify-between font-mono text-[9px]">
              <div className="space-y-1.5">
                <div className="text-rose-300/80">02 TASK SPLIT</div>
                {[
                  ['research', 34, '#F43F5E'],
                  ['review', 42, '#FB7185'],
                  ['build', 24, '#38BDF8'],
                ].map(([lbl, pct, col]) => (
                  <div key={String(lbl)} className="space-y-0.5">
                    <div className="flex justify-between">
                      <span className="text-slate-300">{lbl}</span>
                      <span className="tabular-nums text-white">{pct}%</span>
                    </div>
                    <div className="h-1.5 bg-white/[0.06]">
                      <div style={{ width: `${pct}%`, backgroundColor: String(col) }} className="h-full" />
                    </div>
                  </div>
                ))}
              </div>
              {renderRuleButtons('#F43F5E')}
            </div>

            <div className="hidden lg:flex lg:col-span-2 border-r border-rose-500/15 p-2.5 flex-col justify-between font-mono">
              <div className="text-[9px] text-rose-300/80">03 TRANSFERS COST</div>
              <div>
                <div className="text-2xl font-bold text-rose-400 tabular-nums">$0.038</div>
                <svg viewBox="0 0 140 28" className="w-full h-7 mt-1 overflow-visible">
                  <polyline
                    fill="none"
                    stroke="#F43F5E"
                    strokeWidth="1.2"
                    points={Array.from({ length: 15 }, (_, i) => {
                      const x = i * 10;
                      const y = 14 + Math.sin(i * 0.7 + telemetryTick * 0.45) * 9;
                      return `${x},${y.toFixed(1)}`;
                    }).join(' ')}
                  />
                </svg>
              </div>
              <div className="text-[9px] text-slate-400 tabular-nums">
                THROUGHPUT · 4,2{(telemetryTick % 9) + 1}0/s
              </div>
            </div>

            <div className="col-span-1 lg:col-span-5 flex flex-col min-h-0">
              {renderLiveStreamPanel('SWARM // BENCHMARK_LOG', '#F43F5E', true)}
            </div>
          </section>
        </div>
      );
    }

    // Default fallback deck (Pipeline / Chromatic surfaces)
    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <section className="relative flex-[1.55] min-h-[180px] w-full overflow-hidden border-b border-white/[0.08]">
          {stageElement}
        </section>

        <section className="flex-1 min-h-[155px] grid grid-cols-1 lg:grid-cols-12 bg-[#020305] overflow-hidden">
          <div className="hidden lg:flex lg:col-span-2 border-r border-white/[0.08] p-2.5 flex-col justify-between font-mono text-[9.5px]">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[9px] text-slate-500 border-b border-white/[0.06] pb-1">
                <span>STREAM</span>
                <span className="text-cyan-400 tabular-nums">4.1s</span>
              </div>
              {[
                ['scheduled', '09:30', '#22D3EE'],
                ['events', '142/s', '#10B981'],
                ['queued', '08', '#F59E0B'],
                ['verified', '100%', '#EC4899'],
              ].map(([k, v, col]) => (
                <div key={k} className="flex items-center justify-between">
                  <span className="text-slate-400">{k}</span>
                  <span className="tabular-nums font-semibold" style={{ color: col }}>
                    {v}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-1.5 border-t border-white/[0.06]">
              <div className="text-[8.5px] text-slate-500 mb-1">RULES</div>
              {renderRuleButtons('#22D3EE')}
            </div>
          </div>

          <div className="hidden lg:flex lg:col-span-3 border-r border-white/[0.08] p-2.5 flex-col justify-between font-mono text-[9.5px]">
            <div className="flex items-center justify-between text-[9px] text-slate-500 border-b border-white/[0.06] pb-1">
              <span>DISPATCH</span>
              <span className="text-emerald-400 tabular-nums">6 workers</span>
            </div>
            <div className="space-y-1.5 my-auto">
              {[
                ['opus pull', 88, '#10B981'],
                ['kb.load', 74, '#FACC15'],
                ['score_head', 94, '#22D3EE'],
                ['draft', 68, '#EC4899'],
                ['gate_check', 91, '#A855F7'],
              ].map(([name, val, col], idx) => {
                const pct = Math.min(100, Number(val) + ((telemetryTick + idx) % 6));
                return (
                  <div key={String(name)} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[9px]">
                      <span className="text-slate-300">{name}</span>
                      <span className="tabular-nums" style={{ color: String(col) }}>
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1 bg-white/[0.06]">
                      <div
                        className="h-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: String(col) }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="hidden lg:flex lg:col-span-2 border-r border-white/[0.08] p-2.5 flex-col justify-between font-mono text-[9.5px]">
            <div className="flex items-center justify-between text-[9px] text-slate-500 border-b border-white/[0.06] pb-1">
              <span>FORMULAS — LIVE</span>
              <span className="text-amber-400">1/7</span>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[9px]">
                <span className="text-slate-400">max</span>
                <span className="text-amber-400 font-bold tabular-nums">100%</span>
              </div>
              <div className="h-2.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500" />
              <div className="pt-1 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">chats</span>
                  <span className="text-white tabular-nums">{450 + (telemetryTick % 12)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">hit rate</span>
                  <span className="text-emerald-400 tabular-nums">94.2%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">tokens</span>
                  <span className="text-cyan-400 tabular-nums">{estTokens.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="col-span-1 lg:col-span-5 flex flex-col min-h-0 overflow-hidden">
            <div className="px-3 pt-1.5 pb-1 border-b border-white/[0.06] flex items-center justify-between bg-[#030508] shrink-0">
              <span className="font-mono text-[9px] text-slate-500">OUTPUT / HUMAN GATE</span>
              <span className="font-mono text-lg font-bold text-white tabular-nums leading-none">
                ${activeConversation.messages.length === 0 ? '0' : costStr}
              </span>
            </div>
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {renderLiveStreamPanel('PIPELINE // EXECUTION_LOG', '#22D3EE')}
            </div>
          </div>
        </section>
      </div>
    );
  };

  return (
    <div
      className="h-dvh w-full flex flex-col overflow-hidden bg-[#000000] text-slate-100 relative"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files.length > 0) {
          void processFiles(e.dataTransfer.files);
        }
      }}
    >
      {isDragging && (
        <div className="fixed inset-4 z-50 border border-dashed border-cyan-400 bg-black/90 flex items-center justify-center pointer-events-none">
          <p className="font-mono text-xs text-cyan-300">Drop images or source files to attach</p>
        </div>
      )}

      {/* Minimal Top Bar matching Frames 00:02 & 00:04 */}
      <header className="h-9 px-3 border-b border-white/[0.08] bg-[#020305] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileRailOpen(true)}
            aria-label="Open menu"
            className="lg:hidden p-1 text-slate-400 hover:text-white"
          >
            <Menu className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] font-bold tracking-widest text-white whitespace-nowrap shrink-0">
            {settings.brandTitle || 'SECOND BRAIN'}
          </span>
          <span
            className="hidden sm:inline font-mono text-[9.5px] whitespace-nowrap"
            style={{ color: activeModeMeta.color }}
          >
            // {activeModeMeta.deskTitle}
          </span>
        </div>

        {/* Clean Flat Horizontal Mode Strip (Zero Pill Clutter) */}
        <nav className="hidden md:flex items-center gap-3.5 overflow-x-auto">
          {STAGE_MODES.map((m) => {
            const active = settings.visualMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSettings((s) => ({ ...s, visualMode: m.id }));
                  appendLiveLog('[engine]', m.color, 'stage', `view -> ${m.label.toLowerCase()}`, '60FPS');
                }}
                className={`py-1 font-mono text-[10.5px] uppercase tracking-wider border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'border-transparent text-slate-500 hover:text-slate-200'
                }`}
                style={active ? { color: m.color, borderBottomColor: m.color } : undefined}
              >
                {m.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <ModelSelector
            selectedModel={activeConversation.model}
            providerStatus={providerStatus}
            accent={settings.accent}
            onSelect={handleSelectModel}
          />
          <button
            type="button"
            onClick={() =>
              isRightOpen ? setIsRightOpen(false) : openInspector('customize')
            }
            aria-label="Workspace settings and inspector"
            className="p-1.5 border border-white/[0.12] bg-[#040507] text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {renderModeWorkspace()}

      {renderPromptComposer(modeAccentHex, activeModeMeta.id === 'brain' ? 'Claude' : 'Message')}

      {/* Mobile Drawer */}
      {isMobileRailOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/80" onClick={() => setIsMobileRailOpen(false)} />
          <div className="relative z-10 w-64 h-full bg-[#040507] border-r border-white/15 p-3 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between font-mono text-xs text-white">
              <span>ENGINE</span>
              <button
                type="button"
                onClick={() => setIsMobileRailOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {STAGE_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSettings((s) => ({ ...s, visualMode: m.id }));
                    setIsMobileRailOpen(false);
                  }}
                  className={`px-2 py-1 border font-mono text-[10.5px] ${
                    settings.visualMode === m.id
                      ? 'border-white/30 bg-white/10 text-white'
                      : 'border-white/10 text-slate-400'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Customize / Intelligence Drawer */}
      {isRightOpen && (
        <div className="fixed inset-y-0 right-0 z-40 flex shadow-2xl">
          <IntelligencePanel
            activeTab={rightTab}
            onTabChange={setRightTab}
            draft={intelDraft}
            onDraftChange={setIntelDraft}
            onSendToChat={(text) => {
              setInput(text);
              textareaRef.current?.focus();
            }}
            settings={settings}
            onSettingsChange={setSettings}
            onExportHtml={handleExportHtml}
            accent={settings.accent}
            onClose={() => setIsRightOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
