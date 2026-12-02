import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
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
  DEFAULT_CONTEXT_MODULES,
  DEFAULT_STUDIO_SETTINGS,
  getModelOption,
  getRoleById,
} from './data/roles';
import {
  Attachment,
  Brain3DMode,
  ChatMessage,
  ContextModule,
  Conversation,
  ModelId,
  PeerInfo,
  PeerMessage,
  ProviderStatus,
  RoleId,
  StageEngine,
  StudioSettings,
  VisualMode,
} from './types';
import { MarkdownRenderer } from './components/MarkdownRenderer';
import { IntelligencePanel } from './components/IntelligencePanel';
import { AI_OPS_MODES, AiOpsStage, hslCol } from './components/AiOpsStage';
import { BRAIN_3D_MODES, SecondBrainStage } from './components/SecondBrainStage';
import {
  AiOpsCardGrid,
  AiOpsKpiStrip,
  AiOpsTicker,
  AiOpsTriStrip,
} from './components/AiOpsTelemetry';
import { SecondBrainTelemetryDeck } from './components/SecondBrainTelemetry';
import { ModelSelector } from './components/ModelSelector';
import { RoleSelector, ThreadSelector } from './components/WorkspaceMenus';
import { IntroSplash } from './components/IntroSplash';
import { CommsPanel } from './components/CommsPanel';

const STORAGE_KEY = 'ai_ops_conversations_v1';
const SETTINGS_KEY = 'ai_ops_settings_v1';
const MODULES_KEY = 'ai_ops_modules_v1';
const LEGACY_STORAGE_KEY = 'orbital_conversations_v7';
const LEGACY_SETTINGS_KEY = 'orbital_settings_v7';

const VALID_VISUAL_MODES = new Set<string>(AI_OPS_MODES.map((m) => m.id));
const VALID_BRAIN_MODES = new Set<string>(BRAIN_3D_MODES.map((m) => m.id));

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
  { agent: '[ag-001]', color: '#7fe9ff', action: 'spawn', detail: 'agent worker · load CLAUDE.md', metric: 'haiku' },
  { agent: '[ag-002]', color: '#38f8b4', action: 'index', detail: 'shard · memory.md synced', metric: '4/4' },
  { agent: '[gate_01]', color: '#ff6edc', action: 'eval', detail: 'eval passed · semantic invariant', metric: 'PASS' },
  { agent: '[ag-003]', color: '#fbbf24', action: 'route', detail: 'route request · zero drift', metric: 'sonnet' },
  { agent: '[kb_sync]', color: '#a855f7', action: 'cache', detail: 'cache warm · vector embed chunk', metric: '94%' },
  { agent: '[ag-004]', color: '#7fe9ff', action: 'commit', detail: 'commit memory · context ring updated', metric: 'ok' },
];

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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function App() {
  const [sessionCode] = useState(() => 1000 + Math.floor(Math.random() * 8999));

  const [settings, setSettings] = useState<StudioSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY) || localStorage.getItem(LEGACY_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const rawMode = String(parsed.visualMode || '');
        const safeMode: VisualMode = VALID_VISUAL_MODES.has(rawMode)
          ? (rawMode as VisualMode)
          : 'live';
        const rawBrainMode = String(parsed.brain3dMode || '');
        const safeBrainMode: Brain3DMode = VALID_BRAIN_MODES.has(rawBrainMode)
          ? (rawBrainMode as Brain3DMode)
          : 'pipeline';
        const safeEngine: StageEngine =
          parsed.stageEngine === 'brain3d' ? 'brain3d' : 'ops';
        return {
          ...DEFAULT_STUDIO_SETTINGS,
          ...(parsed as Partial<StudioSettings>),
          stageEngine: safeEngine,
          visualMode: safeMode,
          brain3dMode: safeBrainMode,
        };
      }
    } catch {
      // Ignore storage errors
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
      // Ignore storage errors
    }
    return DEFAULT_CONTEXT_MODULES;
  });

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Conversation[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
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
  const [autoCycle, setAutoCycle] = useState(true);
  const [showStage, setShowStage] = useState(true);
  const [deckMode, setDeckMode] = useState<'split' | 'chat' | 'telemetry'>('split');
  const [telemetryView, setTelemetryView] = useState<'auto' | 'grid16' | 'swarmDeck'>('auto');
  const [panelView, setPanelView] = useState<'chat' | 'comms' | 'log'>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('room') ? 'comms' : 'chat';
    } catch {
      return 'chat';
    }
  });
  const [peerClientId] = useState<string>(() => {
    try {
      const existing = sessionStorage.getItem('ai_ops_peer_client_id');
      if (existing) return existing;
      const created = `op-${crypto.randomUUID().slice(0, 8)}`;
      sessionStorage.setItem('ai_ops_peer_client_id', created);
      return created;
    } catch {
      return `op-${Math.random().toString(36).slice(2, 10)}`;
    }
  });
  const [peerHandle, setPeerHandle] = useState<string>(() => {
    try {
      const existing = sessionStorage.getItem('ai_ops_peer_handle');
      if (existing) return existing;
      const created = `OP-${Math.floor(1000 + Math.random() * 9000)}`;
      sessionStorage.setItem('ai_ops_peer_handle', created);
      return created;
    } catch {
      return `OP-${Math.floor(1000 + Math.random() * 9000)}`;
    }
  });
  const [peerRoom, setPeerRoom] = useState<string>(() => {
    try {
      const raw = new URLSearchParams(window.location.search).get('room') || '';
      const cleaned = raw
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32);
      return cleaned || 'ops-main';
    } catch {
      return 'ops-main';
    }
  });
  const [peerMessages, setPeerMessages] = useState<PeerMessage[]>([]);
  const [peerPeers, setPeerPeers] = useState<PeerInfo[]>([]);
  const [typingPeerMap, setTypingPeerMap] = useState<Record<string, string>>({});
  const [unreadComms, setUnreadComms] = useState(0);
  const [isMobileRailOpen, setIsMobileRailOpen] = useState(false);
  const [isRightOpen, setIsRightOpen] = useState(false);
  const [showIntro, setShowIntro] = useState<boolean>(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [rightTab, setRightTab] = useState<'intelligence' | 'customize'>('customize');
  const [intelDraft, setIntelDraft] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [telemetryTick, setTelemetryTick] = useState(0);
  const [liveLogs, setLiveLogs] = useState<ExecutionLogEntry[]>(() => {
    const now = Date.now();
    return LOG_TEMPLATES.map((tpl, i) => ({
      ...tpl,
      id: `init-${i}`,
      time: formatTime(now - (LOG_TEMPLATES.length - i) * 650),
    }));
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const commsWsRef = useRef<WebSocket | null>(null);
  const pendingCommsRef = useRef<Array<{ id: string; text: string }>>([]);
  const typingTimeoutRef = useRef<number | null>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const peerHandleRef = useRef(peerHandle);
  peerHandleRef.current = peerHandle;
  const panelViewRef = useRef(panelView);
  panelViewRef.current = panelView;

  const activeConversation =
    conversations.find((c) => c.id === activeId) || conversations[0];
  const activeRole = getRoleById(activeConversation.roleId);
  const activeModelMeta = getModelOption(activeConversation.model);

  const activeModeMeta = useMemo(
    () => AI_OPS_MODES.find((m) => m.id === settings.visualMode) || AI_OPS_MODES[0],
    [settings.visualMode]
  );

  const activeBrainMeta = useMemo(
    () => BRAIN_3D_MODES.find((m) => m.id === settings.brain3dMode) || BRAIN_3D_MODES[0],
    [settings.brain3dMode]
  );

  const isBrain3D = settings.stageEngine === 'brain3d';

  const primaryCol = isBrain3D
    ? activeBrainMeta.color
    : hslCol(activeModeMeta.h[0], 1, settings.lightTheme ? 36 : 65);
  const secondaryCol = hslCol(activeModeMeta.h[2], 1, settings.lightTheme ? 40 : 62);

  const appendLiveLog = (
    agent: string,
    color: string,
    action: string,
    detail: string,
    metric: string
  ) => {
    setLiveLogs((prev) => [
      ...prev.slice(-24),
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
          const jitterMs = isStreaming ? 18 + (next % 45) : 92 + (next % 240);
          setLiveLogs((logs) => [
            ...logs.slice(-24),
            {
              id: `tick-${next}-${Date.now()}`,
              time: formatTime(Date.now()),
              agent: tpl.agent,
              color: tpl.color,
              action: tpl.action,
              detail: isStreaming
                ? `${activeModelMeta.shortLabel.toLowerCase()} · ${tpl.detail}`
                : tpl.detail,
              metric: tpl.metric === 'PASS' || tpl.metric === 'ok' ? `${jitterMs}ms` : tpl.metric,
            },
          ]);
          return next;
        });
      },
      isStreaming ? 240 : 420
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
    let closedByCleanup = false;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let attempts = 0;

    const connect = () => {
      if (closedByCleanup) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws/comms`;
      const ws = new WebSocket(wsUrl);
      commsWsRef.current = ws;

      ws.onopen = () => {
        attempts = 0;
        ws.send(
          JSON.stringify({
            type: 'room:join',
            room: peerRoom,
            clientId: peerClientId,
            handle: peerHandleRef.current,
          })
        );
        if (pendingCommsRef.current.length > 0) {
          const queued = [...pendingCommsRef.current];
          pendingCommsRef.current = [];
          queued.forEach((item) => {
            ws.send(JSON.stringify({ type: 'chat:send', id: item.id, text: item.text }));
          });
        }
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as
            | { type: 'room:init'; room: string; messages: PeerMessage[]; peers: PeerInfo[] }
            | { type: 'presence:update'; room: string; peers: PeerInfo[] }
            | { type: 'chat:message'; room: string; message: PeerMessage }
            | { type: 'typing:update'; room: string; clientId: string; handle: string; isTyping: boolean }
            | { type: 'pong' };

          if (data.type === 'room:init' && data.room === peerRoom) {
            const seen = new Set<string>();
            const deduped = (data.messages || []).filter((m) => {
              if (seen.has(m.id)) return false;
              seen.add(m.id);
              return true;
            });
            setPeerMessages(deduped);
            setPeerPeers(data.peers || []);
            setTypingPeerMap({});
          } else if (data.type === 'presence:update' && data.room === peerRoom) {
            setPeerPeers(data.peers || []);
          } else if (data.type === 'chat:message' && data.room === peerRoom) {
            const incoming = data.message;
            setPeerMessages((prev) => {
              if (prev.some((m) => m.id === incoming.id)) return prev;
              return [...prev.slice(-199), incoming];
            });
            setTypingPeerMap((prev) => {
              if (!prev[incoming.senderId]) return prev;
              const next = { ...prev };
              delete next[incoming.senderId];
              return next;
            });
            if (incoming.senderId !== peerClientId) {
              if (panelViewRef.current !== 'comms') {
                setUnreadComms((c) => c + 1);
              }
              appendLiveLog(
                '[comms]',
                '#38f8b4',
                'recv',
                `${incoming.senderHandle}: ${incoming.text.slice(0, 36)}`,
                `#${peerRoom}`
              );
            }
          } else if (
            data.type === 'typing:update' &&
            data.room === peerRoom &&
            data.clientId !== peerClientId
          ) {
            setTypingPeerMap((prev) => {
              const next = { ...prev };
              if (data.isTyping) {
                next[data.clientId] = data.handle;
              } else {
                delete next[data.clientId];
              }
              return next;
            });
          }
        } catch {
          // Ignore malformed server payload
        }
      };

      ws.onclose = () => {
        if (pingTimer !== null) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        if (commsWsRef.current === ws) {
          commsWsRef.current = null;
        }
        if (!closedByCleanup) {
          attempts += 1;
          const delay = Math.min(8000, 800 * Math.pow(1.6, attempts - 1));
          reconnectTimer = window.setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      closedByCleanup = true;
      if (pingTimer !== null) window.clearInterval(pingTimer);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      commsWsRef.current?.close();
      commsWsRef.current = null;
    };
  }, [peerRoom, peerClientId]);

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
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [input]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (showIntro) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPanelView('chat');
        if (deckMode === 'telemetry') setDeckMode('split');
        textareaRef.current?.focus();
        return;
      }

      if (e.key === 'Escape') {
        if (isMobileRailOpen || isRightOpen) {
          setIsMobileRailOpen(false);
          setIsRightOpen(false);
        } else {
          setSettings((prev) =>
            prev.canvasSplit === 'full' ? { ...prev, canvasSplit: 'split' } : prev
          );
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isEditing || e.metaKey || e.ctrlKey || e.altKey) return;

      const pressedKey = e.key.toUpperCase();
      if (settings.stageEngine === 'brain3d') {
        const matchedBrain = BRAIN_3D_MODES.find((m) => m.shortcut === pressedKey);
        if (matchedBrain) {
          setAutoCycle(false);
          setSettings((prev) => ({ ...prev, brain3dMode: matchedBrain.id }));
          appendLiveLog(
            '[3d-lab]',
            matchedBrain.color,
            'mode',
            `key ${pressedKey} -> ${matchedBrain.key}`,
            '60FPS'
          );
        }
      } else {
        const matchedMode = AI_OPS_MODES.find((m) => m.shortcut === pressedKey);
        if (matchedMode) {
          setAutoCycle(false);
          setSettings((prev) => ({ ...prev, visualMode: matchedMode.id }));
          appendLiveLog(
            '[engine]',
            hslCol(matchedMode.h[0]),
            'mode',
            `key ${pressedKey} -> ${matchedMode.key}`,
            '60FPS'
          );
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [deckMode, showIntro, settings.stageEngine]);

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
    appendLiveLog('[session]', primaryCol, 'new', 'fresh operator thread ready', 'INIT');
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
    appendLiveLog('[persona]', secondaryCol, 'role', `persona -> ${roleMeta.name}`, 'ACTIVE');
  };

  const handleSelectModel = (model: ModelId) => {
    updateConversation(activeConversation.id, (conv) => ({ ...conv, model }));
    appendLiveLog('[router]', primaryCol, 'switch', `target lane -> ${model}`, 'READY');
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
        '#38f8b4',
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
        appendLiveLog('[gateway]', '#f43f5e', 'alert', message.slice(0, 48), 'RETRY');
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleChangePeerHandle = (nextHandle: string) => {
    const cleaned = nextHandle.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 24);
    if (!cleaned) return;
    setPeerHandle(cleaned);
    try {
      sessionStorage.setItem('ai_ops_peer_handle', cleaned);
    } catch {
      // Ignore
    }
    if (commsWsRef.current?.readyState === WebSocket.OPEN) {
      commsWsRef.current.send(JSON.stringify({ type: 'handle:update', handle: cleaned }));
    }
  };

  const handleSwitchPeerRoom = (nextRoom: string) => {
    const cleaned = nextRoom
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    if (!cleaned || cleaned === peerRoom) return;
    setPeerMessages([]);
    setPeerPeers([]);
    setTypingPeerMap({});
    setPeerRoom(cleaned);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', cleaned);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore
    }
  };

  const emitPeerTyping = (isTyping: boolean) => {
    const ws = commsWsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'typing:set', isTyping }));
  };

  const handleSendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();

    if (panelView === 'comms' && overrideText === undefined) {
      if (!text) return;
      const msgId = `msg_${crypto.randomUUID()}`;
      setInput('');
      if (typingTimeoutRef.current !== null) {
        window.clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
      emitPeerTyping(false);

      const optimistic: PeerMessage = {
        id: msgId,
        room: peerRoom,
        senderId: peerClientId,
        senderHandle: peerHandle,
        text: text.slice(0, 2000),
        createdAt: Date.now(),
      };

      setPeerMessages((prev) =>
        prev.some((m) => m.id === msgId) ? prev : [...prev.slice(-199), optimistic]
      );

      appendLiveLog(
        '[comms]',
        primaryCol,
        'send',
        `${peerHandle}: ${text.slice(0, 40)}${text.length > 40 ? '…' : ''}`,
        `#${peerRoom}`
      );

      const ws = commsWsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'chat:send', id: msgId, text: optimistic.text }));
      } else {
        pendingCommsRef.current.push({ id: msgId, text: optimistic.text });
      }
      return;
    }

    if ((!text && attachments.length === 0) || isStreaming) return;

    setPanelView('chat');
    if (deckMode === 'telemetry') setDeckMode('split');

    const currentConv = activeConversation;
    const isFirstTurn = currentConv.messages.length === 0;

    appendLiveLog(
      '[dispatch]',
      primaryCol,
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
    const transcriptHtml =
      activeConversation.messages.length === 0
        ? `<div class="chat-empty">Session transcript initialized (${escapeHtml(activeModelMeta.label)} · ${escapeHtml(activeRole.name)}). Start chatting inside the live app to populate operator turns.</div>`
        : activeConversation.messages
            .map((m) => {
              const speaker =
                m.role === 'user'
                  ? 'OPERATOR'
                  : (m.model ? getModelOption(m.model).label : activeModelMeta.label).toUpperCase();
              const latencyLabel =
                typeof m.latencyMs === 'number' ? ` · ${m.latencyMs} ms` : '';
              return `<div class="msg"><div class="role">${escapeHtml(speaker)} · ${escapeHtml(formatTime(m.createdAt))}${latencyLabel}</div><div class="body">${escapeHtml(m.content || m.error || '')}</div></div>`;
            })
            .join('');

    const startModeIdx = Math.max(
      0,
      AI_OPS_MODES.findIndex((m) => m.id === settings.visualMode)
    );

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escapeHtml(settings.brandTitle || 'AI / OPS')} — ${escapeHtml(activeConversation.title)}</title>
<style>
:root{--bg:#040508;--panel:#080a10;--line:#161b26;--tx:#cfd8e3;--dim:#5b6676;--a:#7fe9ff;--b:#ff6edc;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--tx);font:11px/1.4 ui-monospace,"SF Mono",Menlo,Consolas,monospace;overscroll-behavior-y:contain}
header{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid var(--line);flex-wrap:wrap;gap:8px}
.brand{letter-spacing:.16em;color:#fff;font-size:12px}.brand i{font-style:normal;color:var(--a)}.brand small{color:var(--dim);margin-left:10px}
nav{display:flex;gap:5px;flex-wrap:wrap}
nav button{background:none;border:1px solid var(--line);color:var(--dim);padding:4px 9px;font:inherit;letter-spacing:.1em;cursor:pointer;transition:.2s;flex:0 0 auto}
nav button:hover{color:#fff}
nav button.on{color:#000;background:var(--a);border-color:var(--a);box-shadow:0 0 14px var(--a)}
.stage{position:relative;height:clamp(340px,58vh,640px);min-height:320px;border-bottom:1px solid var(--line);overflow:hidden;cursor:grab;touch-action:none}
.stage::after{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(255,255,255,.025) 0 1px,transparent 1px 3px),radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.65))}
canvas#c{width:100%;height:100%;display:block}
.tag{position:absolute;left:14px;top:12px;color:var(--dim);letter-spacing:.14em;z-index:2;max-width:calc(100% - 28px)}
.tag b{color:#fff;font-weight:400;display:block;font-size:clamp(14px,3.2vw,22px);margin:3px 0;text-shadow:0 0 18px var(--a)}
.tag em{font-style:normal;color:var(--a)}
.cap{position:absolute;right:14px;bottom:12px;color:var(--dim);text-align:right;z-index:2}.cap span{color:var(--b)}
.kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:1px;background:var(--line);border-bottom:1px solid var(--line)}
.kpi div{background:var(--panel);padding:9px 12px;color:var(--dim)}.kpi b{display:block;font-size:20px;font-weight:400;color:#fff;margin-top:2px}.kpi u{text-decoration:none;color:var(--a);font-size:10px}
.transcript{border-bottom:1px solid var(--line);background:#05070c;padding:14px}
.transcript-head{display:flex;justify-content:space-between;align-items:center;color:var(--dim);border-bottom:1px solid var(--line);padding-bottom:8px;margin-bottom:10px;gap:8px;flex-wrap:wrap}
.transcript-head strong{color:var(--a);font-weight:400}
.msg{border:1px solid var(--line);background:var(--panel);padding:10px 12px;margin-bottom:8px}
.role{color:var(--a);font-size:10px;margin-bottom:5px;letter-spacing:.08em}
.body{white-space:pre-wrap;color:var(--tx);font-size:12px;line-height:1.55;overflow-wrap:anywhere}
.chat-empty{color:var(--dim);padding:10px;border:1px dashed var(--line)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:1px;background:var(--line);border-bottom:1px solid var(--line)}
.card{background:var(--panel);padding:8px 10px;min-height:112px;position:relative;overflow:hidden}
.card::before{content:"";position:absolute;left:0;top:0;height:2px;width:100%;background:linear-gradient(90deg,var(--a),var(--b),transparent)}
.card h4{margin:0 0 6px;font-weight:400;color:var(--dim);letter-spacing:.12em;display:flex;justify-content:space-between}.card h4 span:last-child{color:var(--a)}
.big{font-size:32px;color:#fff;margin-top:10px;text-shadow:0 0 20px var(--b)}
.row{display:flex;justify-content:space-between;color:var(--dim);line-height:1.65}.row span:last-child{color:var(--tx)}
svg{width:100%;height:62px;display:block}
.heat{display:grid;grid-template-columns:repeat(10,1fr);gap:2px}.heat i{aspect-ratio:1;display:block}
.log{padding:10px 14px;height:128px;overflow:hidden;color:var(--dim)}.log b{color:var(--a);font-weight:400}.log em{font-style:normal;color:var(--b)}
.tick{border-top:1px solid var(--line);overflow:hidden;white-space:nowrap;padding:6px 0;color:var(--dim)}
.tick div{display:inline-block;animation:mq 40s linear infinite}@keyframes mq{to{transform:translateX(-50%)}}
.tri{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:var(--line);border-bottom:1px solid var(--line)}.tri>div{background:var(--panel);padding:8px 12px;min-width:0}.tri h4{margin:0 0 4px;font-weight:400;color:var(--dim);letter-spacing:.12em;font-size:9px}.tri b{display:block;color:#fff;font-weight:400;font-size:14px;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tri svg{height:46px}
#intro{position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;cursor:pointer}
#intro.out{pointer-events:none}#intro.done{display:none}
.ibg{position:absolute;inset:0;background:#040508;transition:opacity .7s}#intro.out .ibg{opacity:0}
#ic{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.ibox{position:relative;text-align:center;width:min(560px,90vw);transition:opacity .5s,transform .5s}#intro.out .ibox{opacity:0;transform:scale(1.03)}
.ititle{font-size:clamp(32px,9vw,76px);letter-spacing:.3em;margin-right:-.3em;color:#fff;text-shadow:0 0 30px #7fe9ff,0 0 60px #ff6edc;min-height:1.2em}
.ilog{color:#5b6676;text-align:left;height:84px;margin:18px 0 10px;font-size:12px;overflow:hidden}.ilog b{color:#7fe9ff;font-weight:400}
.ibar{height:2px;background:#161b26}.ibar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7fe9ff,#ff6edc,#ffc850)}
.ienter{margin-top:18px;color:#fff;letter-spacing:.2em;opacity:0;font-size:11px}.ienter.on{opacity:1;animation:bl 1.2s infinite}@keyframes bl{50%{opacity:.3}}
#sk{position:absolute;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));background:none;border:1px solid #161b26;color:#5b6676;padding:6px 12px;font:inherit;letter-spacing:.12em;cursor:pointer;z-index:2;transition:opacity .3s}#intro.out #sk{opacity:0;pointer-events:none}
@media(max-width:768px){nav{flex-wrap:nowrap;overflow-x:auto;max-width:100%;scrollbar-width:none}nav::-webkit-scrollbar{display:none}nav button{padding:6px 10px}.stage{height:clamp(270px,58vw,400px);min-height:260px}.kpi{grid-template-columns:repeat(3,1fr)}.tri>div{padding:6px 8px}.tri h4{font-size:8px}.tri b{font-size:11px}.tri svg{height:30px}}
</style>
</head>
<body>
<div id="intro"><div class="ibg"></div><canvas id="ic"></canvas><div class="ibox"><div class="ititle" id="it"></div><div class="ilog" id="il"></div><div class="ibar"><i id="ib"></i></div><div class="ienter" id="ie">TAP, CLICK OR PRESS ANY KEY TO ENTER</div></div><button id="sk">SKIP ▸</button></div>
<header><div class="brand" title="Replay intro" style="cursor:pointer"><i>◐</i> ${escapeHtml(settings.brandTitle || 'AI / OPS')}<small id="sess">SESSION ${sessionCode}</small></div><nav id="nav"></nav></header>
<section class="stage" id="stage"><canvas id="c"></canvas>
<div class="tag"><em id="t1"></em> · FIELD ACTIVE<b id="t2"></b><span id="t3"></span><br><span>drag to rotate · keys 1–0 · g/h/c</span></div>
<div class="cap" id="cap"></div></section>
<section class="tri"><div><h4>PHASE / PORTRAIT</h4><b id="p1v"></b><svg id="p1" viewBox="0 0 100 40" preserveAspectRatio="none"></svg></div><div><h4>FIELD / DENSITY</h4><b id="p2v"></b><svg id="p2" viewBox="0 0 100 40" preserveAspectRatio="none"></svg></div><div><h4>ROUTE / ACTIVITY</h4><b id="p3v"></b><div class="heat" id="p3" style="grid-template-columns:repeat(14,1fr)"></div></div></section>
<section class="kpi" id="kpi"></section>
<section class="transcript">
  <div class="transcript-head"><strong>SESSION TRANSCRIPT // ${escapeHtml(activeConversation.title)}</strong><span>${escapeHtml(activeModelMeta.label)} · ${activeConversation.messages.length} turns</span></div>
  ${transcriptHtml}
</section>
<section class="grid" id="grid"></section>
<section class="log" id="log"></section>
<div class="tick"><div id="tk"></div></div>
<script>
const M=[
{k:"LIVE",n:"TORUS / CONTEXT RING",h:[180,195,290,320]},
{k:"AGENTS",n:"ORB / PARALLEL AGENTS",h:[300,320,280,340]},
{k:"SKILLS",n:"GRAPH / SECOND BRAIN",h:[42,35,28,50]},
{k:"TERRAIN",n:"WAVE / EVENT FIELD",h:[170,200,230,260]},
{k:"KNOT",n:"KNOT / ORBITAL SYSTEM",h:[90,120,60,150]},
{k:"FIELD",n:"VECTOR / SIGNAL ENGINE",h:[280,300,320,260]},
{k:"SIGNALS",n:"LANDSCAPE / SIGNALS",h:[45,170,300,205]},
{k:"ROUTES",n:"CLAUDE.md / ROUTE BUNDLE",h:[32,40,25,48]},
{k:"RINGS",n:"SPIRAL / LOG FIELD",h:[125,140,100,160]},
{k:"GYROID",n:"GYROID / ZERO SURFACE",h:[20,350,35,340]},
{k:"GRAPH",n:"ROUTING / DECISION GRAPH",h:[320,300,340,280]},
{k:"HOPF",n:"SPACE / HOPF FIBRATION",h:[95,120,280,70]},
{k:"COST",n:"COST MONITOR / BEAMS",h:[325,335,300,345]}];
const INFO=[["v = ∇ × A","264 flow paths"],["Σ ψᵢ → agents","parallel agents"],["G = (V, E)","144 linked notes"],["φ = sin(kx−ωt)+cos(ky+ωt)","superposed wavefronts"],["y(u+2π) = y(u)","luminous section rings"],["∇·v = 0","264 flow paths"],["f(x,t) → signal","beams routed to terrain"],["A ∈ Rⁿ · converge","routes converge"],["r(θ,t) = a + bθ","spiral log field"],["sin x cos y + sin y cos z + sin z cos x = 0","implicit geometry"],["A → Aᵢ · traverse / resolve","active path propagated"],["S³ → S² · interlinked fibers","70 stereographic fibers"],["cost · latency · tokens","−256ms / 8.45"]];
const R=Math.random,TAU=Math.PI*2,S=Math.sin,C=Math.cos;
const col=(h,a=1,l=62)=>\`hsla(\${h},95%,\${l}%,\${a})\`;
let mode=${startModeIdx},P=[],L=[],E=[],NODES=[],auto=${autoCycle ? 'true' : 'false'},mx=0,my=0,tx=0,ty=0,drag=false;
const nav=document.getElementById("nav"),$=id=>document.getElementById(id);
M.forEach((m,i)=>{const b=document.createElement("button");b.textContent=m.k;b.onclick=()=>{auto=false;set(i)};nav.appendChild(b)});
const KEYMAP={"1":0,"2":1,"3":2,"4":3,"5":4,"6":5,"7":6,"8":7,"9":8,"0":9,"g":10,"G":10,"h":11,"H":11,"c":12,"C":12};
addEventListener("keydown",e=>{if(!idone)return;if(e.metaKey||e.ctrlKey||e.altKey)return;const idx=KEYMAP[e.key];if(idx!=null&&idx<M.length){auto=false;set(idx)}});
function set(i){mode=i;dlv=0;ciCnt=0;ciPulse=0;ciLast="";ciHue=M[i].h[0];trf=[];rip=[];lvPu=Array(16).fill(-1);build();const r=document.documentElement.style,h=M[i].h;r.setProperty("--a",col(h[0],1,65));r.setProperty("--b",col(h[2],1,62));
 [...nav.children].forEach((b,j)=>b.classList.toggle("on",j==i));$("t1").textContent=M[i].k;$("t2").textContent=M[i].n;$("t3").textContent=INFO[i][0]}
const cv=$("c"),g=cv.getContext("2d"),st=$("stage");let W,H;
function size(){const d=Math.min(devicePixelRatio||1,2);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0)}
addEventListener("resize",size);new ResizeObserver(size).observe(st);size();
st.addEventListener("pointerdown",e=>{drag=true;lx=e.clientX;ly=e.clientY;try{st.setPointerCapture(e.pointerId)}catch(_){}});
addEventListener("pointerup",()=>drag=false);addEventListener("pointercancel",()=>drag=false);
let lx=0,ly=0;addEventListener("pointermove",e=>{if(!drag)return;tx+=(e.clientX-lx)*.006;ty+=(e.clientY-ly)*.006;lx=e.clientX;ly=e.clientY});
function build(){P=[[],[],[],[]];L=[];E=[];NODES=[];
 if(!mode){for(let i=0;i<7000;i++){const u=R()*TAU,v=R()*TAU,r=1.1+.34*C(v+u*6);P[(u/TAU*4)|0].push([r*C(u),.34*S(v+u*6)*.7,r*S(u)])}}
 if(mode==1){for(let i=0;i<6000;i++){const a=R()*TAU,r=.95+R()*R()*1.7;P[r<1.4?0:r<1.9?1:r<2.4?2:3].push([r*C(a),(R()-.5)*.22*r,r*S(a)])}
  for(let i=0;i<1200;i++){const a=R()*TAU,b=Math.acos(2*R()-1),r=.72*R()**.3;P[R()<.5?0:1].push([r*S(b)*C(a),r*C(b),r*S(b)*S(a)])}}
 if(mode==2){const nm=["CLAUDE.md","memory.md","rules/","skills/","inbox/","decisions.md","projects/","people/","outs/","index.md"];
  for(let i=0;i<90;i++){const p=[(R()-.5)*3.6,(R()-.5)*2.4,(R()-.5)*3.6];P[i%4].push(p);NODES.push(p)}
  for(let i=0;i<90;i++){let n=1+(R()*3|0);while(n--)E.push([i,i<30?(R()*30|0):(R()*90|0)])}NODES.names=nm}
 if(mode==4){for(let k=0;k<44;k++){const th=k/44*TAU,pts=[];for(let i=0;i<=220;i++){const t=i/220*TAU,cx=(S(t)+2*S(2*t))*.6,cy=(C(t)-2*C(2*t))*.6,cz=-S(3*t)*.9,r=.2+.05*S(t*5);
  pts.push([cx+r*C(th+3*t),cy+r*S(th+3*t),cz+r*C(th)*.8])}L.push({p:pts,b:k%4})}}
 if(mode==5){for(let j=0;j<16;j++)for(let f=0;f<14;f++){const Lr=.8+j*.16,ph=f/14*TAU,pts=[];for(let i=1;i<40;i++){const th=.06+i/40*(Math.PI-.12),r=Lr*S(th)**2;pts.push([r*S(th)*C(ph),r*C(th),r*S(th)*S(ph)])}L.push({p:pts,b:j%4})}}
 const bz=(a,b,c,t)=>a*(1-t)*(1-t)+2*b*(1-t)*t+c*t*t;
 if(mode==6){for(let i=0;i<56;i++){const sx=(i/55-.5)*3.4,ex=(R()-.5)*4.2+sx*.2,ez=(R()-.5)*1.2,ey=.75+R()*.2,pts=[];for(let k=0;k<=24;k++){const t=k/24;pts.push([bz(sx,sx*.6,ex,t),bz(-1.6,-1.7,ey,t),bz(0,-.3,ez,t)])}L.push({p:pts,b:i%3});P[i%3].push(pts[24])}
  for(let j=0;j<16;j++){const pts=[],z=-.8+j*.11;for(let k=0;k<=50;k++){const x=(k/50-.5)*4.6;pts.push([x,.85+.12*S(x*2.6+j*.5)*C(j*.7)+j*.008,z])}L.push({p:pts,b:3})}}
 if(mode==7){const N=26;for(let i=0;i<N;i++){const y=(i/(N-1)-.5)*2.6,zz=(i%5-2)*.12,pts=[];for(let k=0;k<=30;k++){const t=k/30;pts.push([bz(-2.8,-1,0,t),bz(y,y*.9,0,t),zz])}for(let k=1;k<=30;k++){const t=k/30;pts.push([bz(0,1,2.8,t),bz(0,y*.9,y,t),zz])}L.push({p:pts,b:i%4});P[0].push([-2.8,y,zz],[2.8,y,zz])}P[1].push([0,0,0])}
 if(mode==8){for(let r=0;r<34;r++){const rad=.5+r*.065,a0=R()*TAU,len=1+R()*4.5,pts=[];for(let k=0;k<=70;k++){const an=a0+len*k/70;pts.push([rad*C(an)*1.5,rad*S(an),S(r)*.1])}L.push({p:pts,b:r%4})}
  for(let i=0;i<90;i++){const an=R()*TAU,r0=.5+R()*.5,r1=r0+.3+R()*1.4;L.push({p:[[r0*C(an)*1.5,r0*S(an),0],[r1*C(an)*1.5,r1*S(an),0]],b:i%4})}}
 if(mode==9){let n=0;for(let t=0;t<260000&&n<6500;t++){const x=(R()-.5)*TAU,y=(R()-.5)*TAU,z=(R()-.5)*TAU;if(Math.abs(S(x)*C(y)+S(y)*C(z)+S(z)*C(x))<.05)P[(n++)%4].push([x*.5,y*.5,z*.5])}}
 if(mode==10){const lay=[1,3,7,16,34],pos=[];lay.forEach((c,l)=>{pos[l]=[];for(let i=0;i<c;i++){const x=c==1?0:(i/(c-1)-.5)*(.7+l*1.05),y=-1.6+l*.55;pos[l].push([x,y,0]);P[l%4].push([x,y,0])}});
  for(let l=1;l<lay.length;l++)pos[l].forEach((q,i)=>{const par=pos[l-1][Math.min(pos[l-1].length-1,Math.floor(i*pos[l-1].length/pos[l].length))],pts=[];for(let k=0;k<=14;k++){const t=k/14,u=t*t*(3-2*t);pts.push([par[0]+(q[0]-par[0])*t,par[1]+(q[1]-par[1])*u,0])}L.push({p:pts,b:l%2})});
  for(let i=0;i<40;i++){const u=pos[4][R()*34|0],v=pos[4][R()*34|0],pts=[];for(let k=0;k<=14;k++){const t=k/14;pts.push([u[0]+(v[0]-u[0])*t,u[1]+.3*S(Math.PI*t),0])}L.push({p:pts,b:2})}}
 if(mode==11){for(let ti=0;ti<5;ti++){const th=.55+ti*.5;for(let fi=0;fi<14;fi++){const ph=fi/14*TAU,pts=[];for(let k=0;k<=90;k++){const t=k/90*TAU,x1=C(th/2)*C(t),x2=C(th/2)*S(t),x3=S(th/2)*C(t+ph),x4=S(th/2)*S(t+ph),d=Math.max(1-x4,.45);pts.push([x1/d*.7,x2/d*.7,x3/d*.7])}L.push({p:pts,b:ti%4})}}}
 if(mode==12){for(let i=0;i<9;i++)for(let o=0;o<4;o++){const x=(i/8-.5)*4.2+(o-1.5)*.05,pts=[];for(let k=0;k<=24;k++)pts.push([x,-1.8+k/24*3.6,0]);L.push({p:pts,b:o%2})}}
}
const pr=(p,a,b,sc,yo=0)=>{let[x,y,z]=p,c=C(a),s=S(a);[x,z]=[x*c-z*s,x*s+z*c];c=C(b);s=S(b);[y,z]=[y*c-z*s,y*s+z*c];const f=4.2/Math.max(1.5,4.2+z);return[W/2+x*sc*f,H/2+(y+yo)*sc*f,f]};
const MAIN_AI=${JSON.stringify((settings.mainAiName || 'OMNI·AI').trim() || 'OMNI·AI').replace(/</g, '\\u003c')};
const SH=[{n:"ChatGPT",h:156,p:["attn","gpt-4o","tools","ctx"]},{n:"Gemini",h:198,p:["ctx-2m","flash","vision","ground"]},{n:"Claude",h:26,p:["reason","plan","sonnet","code"]},{n:"Llama",h:268,p:["weights","kv-cache","shard","infer"]},{n:"DeepSeek",h:224,p:["moe","r1-step","route","fp8"]},{n:"Grok",h:342,p:["stream","synth","token","eval"]},{n:"Mistral",h:44,p:["sparse","embed","chunk","edge"]},{n:"Qwen",h:174,p:["coder","q-head","align","vocab"]}];
const SHM=[0,4,5,6,7,10,11,12];
let T=0,last=performance.now(),at=0,dlv=0,ciCnt=0,ciPulse=0,ciLast="",ciHue=192,trf=[],rip=[],lvPu=Array(16).fill(-1);const DEL=[4,5,6,7,10,11,12];
function frame(now){const dt=Math.min((now-last)/1000,.05);last=now;T+=dt;at+=dt;
 if(auto&&at>9){at=0;set((mode+1)%M.length)}
 mx+=(tx-mx)*.08;my+=(ty-my)*.08;
 g.globalCompositeOperation="source-over";g.fillStyle="rgba(4,5,8,.22)";g.fillRect(0,0,W,H);g.globalCompositeOperation="lighter";
 const h=M[mode].h,fl=[6,7,8,10,12].includes(mode),md=Math.min(W,H),hasSh=SHM.includes(mode);
 let sc=md*.27,yo=0;
 if(mode==0)sc=md*.285;else if(mode==1||mode==3)sc=md*.215;else if(mode==2)sc=md*.23;else if(mode==4)sc=md*.21;else if(mode==5)sc=md*.235;
 else if(mode==6){sc=Math.min(W/5.6,H/3.3);yo=.32}else if(mode==7)sc=Math.min(W/6.4,H/3.2);else if(mode==8)sc=Math.min(W/8.8,H/6);
 else if(mode==9)sc=md*.25;else if(mode==10){sc=Math.min(W/5.6,H/3.2);yo=.45}else if(mode==11)sc=md*.245;else if(mode==12)sc=Math.min(W/5.4,H/4.2);
 const a=fl?S(T*.3)*.6+mx:T*.3+mx,b=fl?.15+S(T*.25)*.12+my:.5+S(T*.17)*.2+my;
 const corePos=mode==4?[0,1.32,0]:mode==6?[0,.92,0]:mode==10?[0,-1.6,0]:mode==12?[0,-1.52,0]:[0,0,0],cq=pr(corePos,a,b,sc,yo);
 ciPulse=Math.max(0,ciPulse-dt*2.4);
 const sendCore=(sx,sy,li)=>{if(trf.length>=22)return;const sh=SH[li%SH.length],pt=sh.p[((li/SH.length|0)+li)%sh.p.length],dx=cq[0]-sx,dy=cq[1]-sy,ds=Math.hypot(dx,dy)||1;
  if(ds<10){ciCnt++;ciPulse=1;ciLast=sh.n+"·"+pt;ciHue=sh.h;if(rip.length<10)rip.push({p:0,h:sh.h});return}
  const ar=Math.min(44,ds*.22)*(li%2?-1:1);trf.push({sx,sy,ox:(-dy/ds)*ar,oy:(dx/ds)*ar,p:0,h:sh.h,l:sh.n+"·"+pt})};
 const putSh=(hx,hy,dp,li,ox,oy)=>{const sh=SH[li%SH.length],sx=hx+ox,sy=hy+oy,ds=Math.max(2.6,3.2*dp);
  g.strokeStyle=col(sh.h,.65,68);g.lineWidth=.9;g.beginPath();g.moveTo(hx,hy);g.lineTo(sx,sy);g.stroke();
  g.fillStyle=col(sh.h,.96,74);g.beginPath();g.moveTo(sx,sy-ds);g.lineTo(sx+ds,sy);g.lineTo(sx,sy+ds);g.lineTo(sx-ds,sy);g.closePath();g.fill()};
 if(mode==3){const N=40,f=(x,z)=>.38*S(x*2+T)*C(z*2-T*.7)+.28*S(Math.hypot(x,z)*3.2-T*1.6);
  for(let pass=0;pass<2;pass++)for(let i=0;i<N;i++){g.beginPath();for(let j=0;j<N;j++){const u=i/N,v=j/N,x=(pass?v:u)*3.8-1.9,z=(pass?u:v)*3.8-1.9,y=f(x,z),q=pr([x,y*1.2+.15,z],a*.5,.85+my,sc,yo);j?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])}
   g.strokeStyle=col(h[0]+(i/N)*90,.55);g.lineWidth=.8;g.stroke()}}
 else if(L.length){g.lineWidth=mode>5?1:.7;const cs=h.map(x=>col(x,mode>5?.55:.42,66));
  L.forEach((l,li)=>{g.beginPath();const n=l.p.length,pi=((T*.28+li*.137)%1)*(n-1)|0,qs=[];let pq=null;
  l.p.forEach((p,i)=>{let x=p[0],y=p[1],z=p[2];const w=T*1.6+li*.4,am=S(Math.PI*i/(n-1));x+=.07*am*S(w+y*3.5);y+=.07*am*S(w*1.2+x*2.5);
   if(mode==8){const an=T*(.12+li%5*.04)*(li%2?1:-1),c2=C(an),s2=S(an);[x,y]=[x*c2-y*s2,x*s2+y*c2]}
   const q=pr([x,y,z],a,b,sc,yo);qs.push(q);if(i==pi)pq=q;i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])});
  g.strokeStyle=cs[l.b];g.stroke();
  if(DEL.includes(mode)){const u=(T*.28+li*.137)%1,wr=l.pu!=null&&u<l.pu,hm=mode==7&&l.pu!=null&&l.pu<.5&&u>=.5;if(wr)dlv++;
   if(hasSh&&pq&&(wr||hm)&&li%Math.max(1,L.length/28|0)==0)sendCore(pq[0],pq[1],li);
   l.pu=u;const dh=hasSh?SH[li%SH.length].h:h[l.b],hc=col(dh,1,82);
   for(let k=0;k<7;k++){const q=qs[Math.max(0,pi-k*2)],z=4-k*.45;g.fillStyle=col(dh,.95-k*.12,85);g.fillRect(q[0]-z/2,q[1]-z/2,z,z)}
   if(hasSh&&pq){const pv=qs[Math.max(0,pi-1)],dx=pq[0]-pv[0],dy=pq[1]-pv[1],ln=Math.hypot(dx,dy)||1,sg=li%2? -1:1;putSh(pq[0],pq[1],pq[2],li,(-dy/ln)*8*sg-(dx/ln)*4,(dx/ln)*8*sg-(dy/ln)*4)}
   const e=qs[n-1],f=u<.1?u/.1:0;g.strokeStyle=hc;g.lineWidth=1;g.globalAlpha=f?1-f:.45;g.beginPath();g.arc(e[0],e[1],3+f*16,0,TAU);g.stroke();g.globalAlpha=1;g.lineWidth=mode>5?1:.7;
   if(f){g.fillStyle=hc;g.fillRect(e[0]-3,e[1]-3,6,6)}}
  else if(pq){g.fillStyle="rgba(255,255,255,.95)";g.fillRect(pq[0]-1.5,pq[1]-1.5,3,3)}});P.forEach((arr,bi)=>{g.fillStyle=col(h[bi],.9,72);arr.forEach((p,i)=>{const q=pr(p,a,b,sc,yo),z=2.6*q[2]*(1+.5*S(T*3+i*.7));g.fillRect(q[0],q[1],z,z)})})}
 else{if(mode==2)NODES.forEach((p,i)=>{p[0]+=.004*S(T*1.3+i);p[1]+=.004*C(T*1.1+i*1.7);p[2]+=.004*S(T+i*.7)});const q=P.map((arr,bi)=>arr.map(p=>pr(p,a+(mode<2||mode==9?T*(1.1-bi*.35):0),b,sc,yo)));
  if(mode==2){g.lineWidth=.7;g.strokeStyle=col(h[0],.16);g.beginPath();
   E.forEach(e=>{const A=NODES[e[0]],B=NODES[e[1]];const u=pr(A,a,b,sc,yo),v=pr(B,a,b,sc,yo);g.moveTo(u[0],u[1]);g.lineTo(v[0],v[1])});g.stroke()}
  q.forEach((arr,bi)=>{g.fillStyle=col(h[bi],.85);const sz=mode==2?3:1.5;arr.forEach(p=>g.fillRect(p[0],p[1],sz*p[2],sz*p[2]))});
  if(mode==0){for(let ci=0;ci<16;ci++){const bi=ci%4,sa=a+T*(1.1-bi*.35),ub=(T*.22+ci/16)%1,sh=SH[ci%SH.length];let hp=null,pp=null;
   for(let k=6;k>=0;k--){const uk=(ub-k*.006+1)%1,ur=uk*TAU,vr=(ci*.9+uk*3)*TAU,r=1.1+.34*C(vr+ur*6),pt=pr([r*C(ur),.34*S(vr+ur*6)*.7,r*S(ur)],sa,b,sc,yo),tz=(4.2-k*.45)*pt[2];
    g.fillStyle=col(sh.h,.95-k*.12,82);g.fillRect(pt[0]-tz/2,pt[1]-tz/2,tz,tz);if(k==1)pp=pt;if(k==0)hp=pt}
   if(hp){const ph=(ub*2+ci*.19)%1;if(lvPu[ci]>=0&&ph<lvPu[ci])sendCore(hp[0],hp[1],ci);lvPu[ci]=ph;
    const dx=pp?hp[0]-pp[0]:1,dy=pp?hp[1]-pp[1]:0,ln=Math.hypot(dx,dy)||1,sg=ci%2?-1:1;putSh(hp[0],hp[1],hp[2],ci,(-dy/ln)*9*sg,(dx/ln)*9*sg)}}}
  if(mode==2){g.globalCompositeOperation="source-over";g.font="10px ui-monospace,monospace";g.fillStyle=col(h[0],.9,80);NODES.names.forEach((n,i)=>{const p=pr(NODES[i],a,b,sc,yo);g.fillText(n,p[0]+6,p[1]-4)})}
  if(mode==1){const gr=g.createRadialGradient(W/2,H/2,0,W/2,H/2,sc*.9);gr.addColorStop(0,col(310,.6,70));gr.addColorStop(.5,col(290,.18));gr.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=gr;g.fillRect(0,0,W,H)}
 }
 g.globalCompositeOperation="source-over";
 if(mode==12){const gr=g.createRadialGradient(W/2,H/2,0,W/2,H/2,sc*1.3);gr.addColorStop(0,col(325,.55,65));gr.addColorStop(1,"rgba(0,0,0,0)");g.globalCompositeOperation="lighter";g.fillStyle=gr;g.fillRect(0,0,W,H);g.globalCompositeOperation="source-over"}
 if(hasSh){const[cx,cy]=cq;g.save();g.globalCompositeOperation="lighter";const bz=(p0,p1,p2,k)=>(1-k)*(1-k)*p0+2*(1-k)*k*p1+k*k*p2;
  for(let i=trf.length-1;i>=0;i--){const t2=trf[i];t2.p+=dt*1.9;if(t2.p>=1){ciCnt++;ciPulse=1;ciLast=t2.l;ciHue=t2.h;if(rip.length<10)rip.push({p:0,h:t2.h});trf.splice(i,1);continue}
   const t=t2.p,cpx=(t2.sx+cx)*.5+t2.ox,cpy=(t2.sy+cy)*.5+t2.oy,px=bz(t2.sx,cpx,cx,t),py=bz(t2.sy,cpy,cy,t);
   g.strokeStyle=col(t2.h,.28*(1-t*.4),68);g.lineWidth=.9;g.beginPath();g.moveTo(t2.sx,t2.sy);g.quadraticCurveTo(cpx,cpy,cx,cy);g.stroke();
   for(let k=4;k>=0;k--){const kt=Math.max(0,t-k*.035),tx=bz(t2.sx,cpx,cx,kt),ty=bz(t2.sy,cpy,cy,kt),sz=4.2-k*.7;g.fillStyle=col(t2.h,.95-k*.16,80);g.fillRect(tx-sz/2,ty-sz/2,sz,sz)}
   g.fillStyle="#fff";g.fillRect(px-1.5,py-1.5,3,3)}
  for(let i=rip.length-1;i>=0;i--){const rp=rip[i];rp.p+=dt*1.9;if(rp.p>=1){rip.splice(i,1);continue}
   g.strokeStyle=col(rp.h,(1-rp.p)*.75,74);g.lineWidth=1.2;g.beginPath();g.arc(cx,cy,12+rp.p*34,0,TAU);g.stroke()}
  const cgr=g.createRadialGradient(cx,cy,0,cx,cy,32+ciPulse*14);cgr.addColorStop(0,col(ciHue,.55+ciPulse*.3,74));cgr.addColorStop(.55,col(h[0],.16,62));cgr.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=cgr;g.beginPath();g.arc(cx,cy,32+ciPulse*14,0,TAU);g.fill();g.restore();
  g.save();g.globalCompositeOperation="source-over";g.save();g.translate(cx,cy);g.rotate(T*.55);const or=11+ciPulse*3;g.strokeStyle=col(ciHue,.96,76);g.lineWidth=1.1;g.strokeRect(-or,-or,or*2,or*2);g.restore();
  g.save();g.translate(cx,cy);g.rotate(-T*.9+Math.PI/4);const ir=6.5+ciPulse*2;g.strokeStyle="#fff";g.lineWidth=1.1;g.strokeRect(-ir,-ir,ir*2,ir*2);g.restore();
  g.fillStyle="#fff";g.beginPath();g.arc(cx,cy,3.2+ciPulse*1.4,0,TAU);g.fill();
  if(mode==0||mode==5||mode==7||mode==11){const ct=MAIN_AI+" · "+ciCnt,cs2=ciLast?"← "+ciLast:"← receiving AI shards";
   g.font="bold 10px ui-monospace,monospace";const w1=g.measureText(ct).width;g.font="9px ui-monospace,monospace";const w2=g.measureText(cs2).width,cbw=Math.max(w1,w2)+14,cbh=29;
   const cbx=Math.min(Math.max(8,cx-cbw/2),W-cbw-8),cby=Math.min(H-cbh-8,cy+20);
   g.strokeStyle=col(ciHue,.7,70);g.lineWidth=.9;g.beginPath();g.moveTo(cx,cy+12);g.lineTo(cx,cby);g.stroke();
   g.fillStyle="rgba(5,7,12,.9)";g.fillRect(cbx,cby,cbw,cbh);g.strokeStyle=col(ciHue,.9,70);g.lineWidth=1.1;g.strokeRect(cbx,cby,cbw,cbh);
   g.textBaseline="middle";g.font="bold 10px ui-monospace,monospace";g.fillStyle="#fff";g.fillText(ct,cbx+7,cby+9.5);
   g.font="9px ui-monospace,monospace";g.fillStyle=col(ciHue,1,78);g.fillText(cs2,cbx+7,cby+21)}
  g.restore()}
 $("cap").innerHTML=\`<b style="color:#fff;font-weight:400">\${INFO[mode][1]}</b><br>\${DEL.includes(mode)?"delivered <span>"+dlv+"</span> pkts<br>":""}t <span>\${T.toFixed(3)}</span> / Δt \${dt.toFixed(3)}s<br>\${(1/Math.max(dt,.001)).toFixed(0)} fps\`;
 requestAnimationFrame(frame)}
const kp=[["TOKENS / S",()=>(R()*900+300|0)+"k"],["AGENTS",()=>12+(R()*20|0)],["COST / HR",()=>"$"+(R()*40+5).toFixed(2)],["CACHE HIT",()=>(80+R()*19).toFixed(1)+"%"],["LATENCY",()=>(R()*80+20|0)+"ms"],["UPTIME",()=>"99.9"+(R()*9|0)+"%"]];
const kpi=$("kpi");kp.forEach(k=>{const d=document.createElement("div");d.innerHTML=\`\${k[0]}<b></b><u>▲ live</u>\`;kpi.appendChild(d);k.push(d.querySelector("b"))});
const NM=["agent_list","context_map","tool_calls","skill_grid","tokens","queue","latency","cost_budget","index_shard","memory_diff","cache_hit","eval_deploy","router","embed","commit","trace"],grid=$("grid"),cards=[];
NM.forEach((n,i)=>{const d=document.createElement("div");d.className="card";d.innerHTML=\`<h4><span>\${n.toUpperCase().replace("_"," ")}</span><span>\${10+(R()*89|0)}</span></h4><div></div>\`;grid.appendChild(d);cards.push({t:i%6,e:d.lastChild,h:Array.from({length:32},()=>R()),i})});
const spark=(h,c,f)=>{const p=h.map((v,i)=>\`\${i*180/31},\${58-v*50}\`).join(" ");return\`<svg viewBox="0 0 180 60" preserveAspectRatio="none">\${f?\`<polygon points="0,60 \${p} 180,60" fill="\${c.replace(/[\\d.]+\\)$/,".18)")}"/>\`:""}<polyline points="\${p}" fill="none" stroke="\${c}" stroke-width="1.5"/></svg>\`};
function tick(){const h=M[mode].h;
 kp.forEach(k=>k[2].textContent=k[1]());
 cards.forEach(o=>{o.h.push(R()*.6+.2+.2*S(T+o.i));o.h.shift();const c=col(h[o.i%4]),t=o.t;let s="";
  if(t==0)s=spark(o.h,c,1);
  else if(t==1)s=\`<svg viewBox="0 0 180 60" preserveAspectRatio="none">\${o.h.map((v,i)=>\`<rect x="\${i*5.8}" y="\${60-v*56}" width="4" height="\${v*56}" fill="\${col(h[i%4],.9)}"/>\`).join("")}</svg>\`;
  else if(t==2)s=\`<div class="big">$\${(R()*90+10).toFixed(2)}</div><div class="row"><span>per session</span><span>live</span></div>\`;
  else if(t==3)s=\`<div class="heat">\${Array.from({length:40},()=>\`<i style="background:\${col(h[R()*4|0],R()*.9+.05,55)}"></i>\`).join("")}</div>\`;
  else if(t==4)s=["router","embed","commit","render","cache"].map(k=>\`<div class="row"><span>\${k}.\${["index","queue","task"][R()*3|0]}</span><span>\${(R()*900).toFixed(1)}</span></div>\`).join("");
  else{const v=40+(R()*55|0);s=\`<svg viewBox="0 0 60 60" style="height:74px"><circle cx="30" cy="30" r="24" fill="none" stroke="#161b26" stroke-width="4"/><circle cx="30" cy="30" r="24" fill="none" stroke="\${c}" stroke-width="4" stroke-linecap="round" stroke-dasharray="\${v*1.51} 151" transform="rotate(-90 30 30)"/><text x="30" y="34" fill="#fff" font-size="11" text-anchor="middle">\${v}%</text></svg>\`}
  o.e.innerHTML=s});tri()}
function tri(){const h=M[mode].h,c=col(h[0]),c2=col(h[2]);let p="";for(let i=0;i<=80;i++){const t=i/80*TAU;p+=\`\${50+42*S(3*t+T)},\${20+17*S(2*t)} \`}
 $("p1").innerHTML=\`<polyline points="\${p}" fill="none" stroke="\${c}" stroke-width="1.2"/>\`;
 let bs="";for(let i=0;i<28;i++){const v=Math.exp(-Math.pow(i-14+4*S(T*.7),2)/26)*34+2;bs+=\`<rect x="\${i*3.6}" y="\${40-v}" width="2.4" height="\${v}" fill="\${c2}"/>\`}$("p2").innerHTML=bs;
 $("p3").innerHTML=Array.from({length:42},()=>\`<i style="background:\${col(h[R()*4|0],R()*.9+.1,58)}"></i>\`).join("");
 $("p1v").textContent=INFO[mode][0].split(" · ")[0];$("p2v").textContent=(120+R()*200|0)+" paths";$("p3v").textContent=["analytic","parallel","continuous","periodic"][mode%4]}
const lg=$("log"),vb=["spawn agent","load CLAUDE.md","index shard","patch applied","cache warm","eval passed","route request","embed chunk","commit memory"];
function logLine(){const d=document.createElement("div");d.innerHTML=\`<b>[\${new Date().toTimeString().slice(0,8)}]</b> \${vb[R()*vb.length|0]} · <em>\${R()*900|0}ms</em> · ok\`;lg.appendChild(d);while(lg.children.length>9)lg.firstChild.remove()}
const tt=NM.map(n=>\`\${n} \${(R()*900).toFixed(1)}\`).join("  ·  ");$("tk").textContent=tt+"  ·  "+tt+"  ·  ";
set(mode);tick();setInterval(tick,350);setInterval(logLine,420);requestAnimationFrame(frame);

const ic=$("ic"),ig=ic.getContext("2d");let iw,ih;
function isz(){const d=Math.min(devicePixelRatio||1,2);iw=ic.clientWidth||innerWidth;ih=ic.clientHeight||innerHeight;ic.width=iw*d;ic.height=ih*d;ig.setTransform(d,0,0,d,0,0)}isz();addEventListener("resize",isz);
const BT=${JSON.stringify(settings.brandTitle || 'AI / OPS').replace(/</g, '\\u003c')};
const IP=Array.from({length:1100},()=>({sx:R(),sy:R(),a:R()*TAU,q:.55+R()*.6,h:R()*150+180,s:R(),dr:.55+R()*1.45,tw:(R()-.5)*.9}));
const LG=[[.4,"boot field engine"],[1.2,"load 13 scenes"],[2,"route packets"],[2.8,"sync dashboards"],[3.6,"system online"]];
let idone=true,iexit=false,it0=0,iet=0,ish=0,tl="";
function startIntro(){idone=false;iexit=false;it0=performance.now();ish=0;tl="";$("it").textContent="";$("il").innerHTML="";$("ib").style.width="0";$("ie").classList.remove("on");$("intro").classList.remove("out","done");isz();ig.clearRect(0,0,iw,ih);requestAnimationFrame(ifr)}
function endIntro(){if(idone||iexit)return;iexit=true;iet=performance.now();$("intro").classList.add("out");at=0;setTimeout(()=>{if(iexit){idone=true;$("intro").classList.add("done")}},920)}
function ifr(now){if(idone)return;const ft=iexit?iet:now,t=(ft-it0)/1000,ep=iexit?Math.min(1,(now-iet)/900):0;
 if(iexit){ig.globalCompositeOperation="destination-out";ig.fillStyle=\`rgba(0,0,0,\${(.18+ep*.22).toFixed(3)})\`;ig.fillRect(0,0,iw,ih);ig.globalCompositeOperation="lighter"}
 else{ig.globalCompositeOperation="source-over";ig.fillStyle="rgba(4,5,8,.22)";ig.fillRect(0,0,iw,ih);ig.globalCompositeOperation="lighter"}
 const e=Math.min(1,Math.max(0,(t-.2)/3)),ee=e*e*(3-2*e),cx=iw/2,cy=ih/2,rr=Math.min(iw*.42,ih*.5),sc2=ep*ep,fm=Math.max(0,1-Math.pow(ep,1.35));
 if(fm>.01){IP.forEach(p=>{const an=p.a+t*(.3+p.s*.25)*ee+p.tw*ep*1.4,tx=cx+C(an)*rr*p.q*1.1,ty=cy+S(an)*rr*p.q*.4;let x=p.sx*iw+(tx-p.sx*iw)*ee,y=p.sy*ih+(ty-p.sy*ih)*ee;if(iexit){const dx=x-cx,dy=y-cy,ds=Math.hypot(dx,dy)||1,bs=sc2*rr*p.dr*1.35;x+=(dx/ds)*bs+C(an+1.1)*ep*2.2;y+=(dy/ds)*bs+S(an+1.1)*ep*2.2}ig.fillStyle=col(p.h,(.35+.55*ee)*fm,65);const sz=(1+ee*1.6)*(1-ep*.45);ig.fillRect(x,y,sz,sz)});
  const gr=ig.createRadialGradient(cx,cy,0,cx,cy,rr*(.9+ep*.5));gr.addColorStop(0,col(300,.22*ee*fm,60));gr.addColorStop(1,"rgba(0,0,0,0)");ig.fillStyle=gr;ig.fillRect(0,0,iw,ih)}
 if(!iexit){$("it").textContent=BT.slice(0,Math.min(BT.length,Math.max(0,((t-1)/.12)|0)));
  while(ish<LG.length&&t>=LG[ish][0])ish++;
  const html=LG.slice(Math.max(0,ish-4),ish).map(l=>\`<div><b>&gt;</b> \${l[1]} \${"·".repeat(Math.max(2,22-l[1].length))} <b>ok</b></div>\`).join("");if(html!==tl){$("il").innerHTML=html;tl=html}
  $("ib").style.width=Math.min(100,t/4*100)+"%";if(t>4.2)$("ie").classList.add("on");if(t>8)endIntro()}
 if(!iexit||ep<1)requestAnimationFrame(ifr)}
$("intro").addEventListener("click",endIntro);addEventListener("keydown",()=>{if(!idone&&!iexit)endIntro()});
$("sk").onclick=e=>{e.stopPropagation();endIntro()};
const br=document.querySelector(".brand");br.style.cursor="pointer";br.title="replay intro";br.onclick=startIntro;
if(matchMedia("(prefers-reduced-motion: reduce)").matches){$("intro").classList.add("out","done");idone=true}else startIntro();
</script>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-ops-${activeConversation.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'session'}.html`;
    a.click();
    URL.revokeObjectURL(url);
    appendLiveLog('[export]', '#38f8b4', 'html', 'exported unified AI / OPS HTML', 'READY');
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

  const latestAssistantText = [...activeConversation.messages]
    .reverse()
    .find((m) => m.role === 'model' && m.content)?.content;

  const cycleNextMode = () => {
    setSettings((prev) => {
      if (prev.stageEngine === 'brain3d') {
        const idx = BRAIN_3D_MODES.findIndex((m) => m.id === prev.brain3dMode);
        const nextIdx = (idx + 1) % BRAIN_3D_MODES.length;
        return { ...prev, brain3dMode: BRAIN_3D_MODES[nextIdx].id };
      }
      const idx = AI_OPS_MODES.findIndex((m) => m.id === prev.visualMode);
      const nextIdx = (idx + 1) % AI_OPS_MODES.length;
      return { ...prev, visualMode: AI_OPS_MODES[nextIdx].id };
    });
  };

  const handleSelectMode = (id: VisualMode) => {
    setAutoCycle(false);
    const spec = AI_OPS_MODES.find((m) => m.id === id) || AI_OPS_MODES[0];
    setSettings((prev) => ({ ...prev, stageEngine: 'ops', visualMode: spec.id }));
    appendLiveLog('[engine]', hslCol(spec.h[0]), 'stage', `mode -> ${spec.key}`, '60FPS');
  };

  const handleSelectBrainMode = (id: Brain3DMode) => {
    setAutoCycle(false);
    const spec = BRAIN_3D_MODES.find((m) => m.id === id) || BRAIN_3D_MODES[0];
    setSettings((prev) => ({ ...prev, stageEngine: 'brain3d', brain3dMode: spec.id }));
    appendLiveLog('[3d-lab]', spec.color, 'stage', `scene -> ${spec.key}`, '60FPS');
  };

  const handleSwitchEngine = (engine: StageEngine) => {
    setSettings((prev) => ({ ...prev, stageEngine: engine }));
    appendLiveLog(
      engine === 'brain3d' ? '[3d-lab]' : '[engine]',
      primaryCol,
      'switch',
      engine === 'brain3d' ? 'Second Brain 3D Lab active' : 'AI / OPS 13-Shard stage active',
      'READY'
    );
  };

  const toggleStageExpand = () => {
    setShowStage(true);
    setSettings((prev) => ({
      ...prev,
      canvasSplit: prev.canvasSplit === 'full' ? 'split' : 'full',
    }));
  };

  const stageHeightClass =
    settings.canvasSplit === 'full'
      ? 'h-[calc(100dvh-132px)] min-h-[420px]'
      : settings.canvasSplit === 'compact'
        ? 'h-[180px] sm:h-[210px] lg:h-[230px]'
        : 'h-[clamp(260px,38vh,400px)]';

  const canSend =
    panelView === 'comms'
      ? Boolean(input.trim())
      : Boolean(input.trim() || attachments.length > 0);
  const isLight = settings.lightTheme;
  const activeContextLabels = useMemo(
    () => contextModules.filter((m) => m.enabled).map((m) => m.filename),
    [contextModules]
  );
  const showSwarmDeck =
    telemetryView === 'swarmDeck' || (telemetryView === 'auto' && isBrain3D);

  const activeStageElement = isBrain3D ? (
    <SecondBrainStage
      mode={settings.brain3dMode}
      accent={settings.accent}
      density={settings.particleDensity}
      lightTheme={settings.lightTheme}
      showGrid={settings.showGrid}
      isStreaming={isStreaming}
      autoCycle={autoCycle}
      isExpanded={settings.canvasSplit === 'full'}
      onToggleExpand={toggleStageExpand}
      onModeCycleNext={cycleNextMode}
      activeModelLabel={activeModelMeta.shortLabel}
      activeContextLabels={activeContextLabels}
      roleName={activeRole.name}
      mainAiName={settings.mainAiName || 'OMNI·AI'}
    />
  ) : (
    <AiOpsStage
      mode={settings.visualMode}
      isStreaming={isStreaming}
      autoCycle={autoCycle}
      showGrid={settings.showGrid}
      lightTheme={settings.lightTheme}
      isExpanded={settings.canvasSplit === 'full'}
      onToggleExpand={toggleStageExpand}
      onModeCycleNext={cycleNextMode}
      activeModelLabel={activeModelMeta.shortLabel}
      mainAiName={settings.mainAiName || 'OMNI·AI'}
    />
  );

  const activeTelemetryElement = showSwarmDeck ? (
    <SecondBrainTelemetryDeck
      mode={settings.brain3dMode}
      tick={telemetryTick}
      isStreaming={isStreaming}
      estTokens={estTokens}
      lastLatency={lastLatency}
      costStr={costStr}
      modelId={activeConversation.model}
      contextModules={contextModules}
      onToggleContextModule={handleToggleContextModule}
      lightTheme={settings.canvasSplit === 'backdrop' ? false : settings.lightTheme}
    />
  ) : (
    <AiOpsCardGrid
      mode={settings.visualMode}
      tick={telemetryTick}
      isStreaming={isStreaming}
      costStr={costStr}
      lightTheme={settings.canvasSplit === 'backdrop' ? false : settings.lightTheme}
    />
  );

  const chatPanel = (
    <div
      className={`flex flex-col h-full min-h-0 ${
        isLight ? 'bg-[#f8f9fb] text-zinc-900' : 'bg-[#06080d] text-[#cfd8e3]'
      }`}
    >
      <div
        className={`h-8 px-3 border-b flex items-center justify-between gap-2 font-mono text-[10px] shrink-0 ${
          isLight ? 'border-zinc-300 bg-[#eff1f5]' : 'border-[#161b26] bg-[#080a10]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 truncate">
          <span style={{ color: primaryCol }}>&#9654;</span>
          <span className={`truncate ${isLight ? 'text-zinc-900' : 'text-white'}`}>
            {panelView === 'chat'
              ? activeConversation.messages.length === 0
                ? `CHAT · ${activeModelMeta.shortLabel.toUpperCase()}`
                : activeConversation.title
              : panelView === 'comms'
                ? `PEERS · #${peerRoom} (${peerPeers.length})`
                : 'LIVE_LOG · EXECUTION_STREAM'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`flex items-center border ${
              isLight ? 'border-zinc-300 bg-white' : 'border-[#161b26] bg-[#040508]'
            }`}
          >
            <button
              type="button"
              onClick={() => setPanelView('chat')}
              className={`px-2 py-0.5 text-[9.5px] font-mono uppercase cursor-pointer whitespace-nowrap ${
                panelView === 'chat'
                  ? 'text-black font-semibold'
                  : isLight
                    ? 'text-zinc-500 hover:text-zinc-900'
                    : 'text-[#5b6676] hover:text-white'
              }`}
              style={panelView === 'chat' ? { backgroundColor: primaryCol } : undefined}
            >
              AI{activeConversation.messages.length > 0 ? ` (${activeConversation.messages.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => {
                setPanelView('comms');
                setUnreadComms(0);
              }}
              className={`px-2 py-0.5 text-[9.5px] font-mono uppercase cursor-pointer whitespace-nowrap ${
                panelView === 'comms'
                  ? 'text-black font-semibold'
                  : isLight
                    ? 'text-zinc-500 hover:text-zinc-900'
                    : 'text-[#5b6676] hover:text-white'
              }`}
              style={panelView === 'comms' ? { backgroundColor: primaryCol } : undefined}
            >
              Peers{unreadComms > 0 ? ` •${unreadComms}` : peerPeers.length > 0 ? ` (${peerPeers.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setPanelView('log')}
              className={`px-2 py-0.5 text-[9.5px] font-mono uppercase cursor-pointer whitespace-nowrap ${
                panelView === 'log'
                  ? isLight
                    ? 'bg-zinc-900 text-white font-semibold'
                    : 'bg-white/15 text-white font-semibold'
                  : isLight
                    ? 'text-zinc-500 hover:text-zinc-900'
                    : 'text-[#5b6676] hover:text-white'
              }`}
            >
              Logs
            </button>
          </div>

          {panelView === 'chat' && activeConversation.messages.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportMarkdown}
                title="Export Markdown"
                className="inline-flex items-center gap-1 text-[#5b6676] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3 h-3" />
                <span className="hidden sm:inline">MD</span>
              </button>
              <button
                type="button"
                onClick={handleClearSession}
                title="New Thread"
                className="inline-flex items-center gap-1 text-[#5b6676] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span className="hidden sm:inline">New</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {panelView === 'comms' ? (
          <CommsPanel
            room={peerRoom}
            clientId={peerClientId}
            handle={peerHandle}
            peers={peerPeers}
            messages={peerMessages}
            typingPeers={Object.values(typingPeerMap)}
            primaryCol={primaryCol}
            secondaryCol={secondaryCol}
            lightTheme={isLight}
            onChangeHandle={handleChangePeerHandle}
            onSwitchRoom={handleSwitchPeerRoom}
          />
        ) : panelView === 'log' ? (
          <div
            ref={logContainerRef}
            className="flex-1 overflow-y-auto px-3 py-2 space-y-1 telemetry-scanlines font-mono text-[10.5px]"
          >
            {liveLogs.slice(-14).map((entry, idx, slice) => {
              const isNewest = idx === slice.length - 1;
              return (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between gap-2 leading-snug whitespace-nowrap ${
                    isNewest ? 'telemetry-glitch-active' : 'telemetry-glitch-entry'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 truncate">
                    <span className="text-[#5b6676] tabular-nums shrink-0">[{entry.time}]</span>
                    <span className="font-semibold shrink-0" style={{ color: entry.color }}>
                      {entry.agent}
                    </span>
                    <span className={isLight ? 'text-zinc-500 shrink-0' : 'text-slate-400 shrink-0'}>
                      {entry.action}
                    </span>
                    <span className={`truncate ${isLight ? 'text-zinc-800' : 'text-[#cfd8e3]'}`}>
                      {entry.detail}
                    </span>
                  </div>
                  <span className="tabular-nums text-[10px] shrink-0" style={{ color: secondaryCol }}>
                    {entry.metric}
                  </span>
                </div>
              );
            })}
          </div>
        ) : activeConversation.messages.length === 0 ? (
          <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between font-mono text-[10.5px]">
                <span>
                  Operator Ready · <strong className={isLight ? 'text-zinc-950' : 'text-white'}>{activeModelMeta.label}</strong>
                </span>
                <span className="text-[#5b6676]">{activeRole.name}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {activeRole.starters.map((st) => (
                  <button
                    key={st.title}
                    type="button"
                    onClick={() => void handleSendMessage(st.prompt)}
                    className={`text-left border px-2.5 py-2 transition-colors cursor-pointer ${
                      isLight
                        ? 'border-zinc-300 bg-white hover:border-zinc-500'
                        : 'border-[#161b26] bg-[#080a10] hover:border-white/25'
                    }`}
                  >
                    <div className="font-mono text-[10.5px] font-semibold truncate" style={{ color: primaryCol }}>
                      {st.title}
                    </div>
                    <div className="font-mono text-[10px] text-[#5b6676] truncate mt-0.5">
                      {st.prompt}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#161b26]/60 font-mono text-[9.5px] text-[#5b6676]">
              <span>Context Rules:</span>
              <div className="flex items-center gap-1 overflow-x-auto">
                {contextModules.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => handleToggleContextModule(mod.id)}
                    className={`px-1.5 py-0.5 border font-mono text-[9px] transition-colors cursor-pointer whitespace-nowrap ${
                      mod.enabled
                        ? 'bg-white/[0.06] text-white'
                        : 'border-transparent text-[#5b6676] hover:text-slate-300'
                    }`}
                    style={mod.enabled ? { borderColor: primaryCol, color: primaryCol } : undefined}
                  >
                    {mod.filename}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-3">
            {activeConversation.messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isLastModel = !isUser && idx === activeConversation.messages.length - 1;
              const msgModel = msg.model ? getModelOption(msg.model) : activeModelMeta;

              if (isUser) {
                return (
                  <div
                    key={msg.id}
                    className={`font-mono text-[11.5px] space-y-1 ${
                      isLight ? 'text-zinc-950' : 'text-white'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span className="font-bold shrink-0" style={{ color: primaryCol }}>
                        &gt;
                      </span>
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
                              className="max-h-24 border border-[#161b26] object-cover"
                            />
                          ) : (
                            <span
                              key={att.id}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 border border-[#161b26] font-mono text-[10px] text-slate-300"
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
                <div
                  key={msg.id}
                  className={`space-y-1 border-t pt-2 ${
                    isLight ? 'border-zinc-200' : 'border-[#161b26]'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[9.5px] text-[#5b6676]">
                    <span className={isLight ? 'text-zinc-700' : 'text-slate-300'}>
                      {msgModel.shortLabel}
                    </span>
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
                            title="Copy response"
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
                            title="Inspect in Intelligence"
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
                          style={{ backgroundColor: primaryCol }}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="font-mono text-[11px] text-[#5b6676]">Streaming...</div>
                  )}
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}

        {/* Latest single-line ops log strip when in chat view */}
        {panelView === 'chat' && (
          <div
            className={`px-3 py-1 border-t telemetry-scanlines font-mono text-[9.5px] shrink-0 ${
              isLight ? 'border-zinc-200 bg-[#eff1f5]' : 'border-[#161b26] bg-[#040508]'
            }`}
          >
            {liveLogs.slice(-1).map((latest) => (
              <div
                key={latest.id}
                className="flex items-center justify-between gap-2 whitespace-nowrap"
              >
                <span className="truncate">
                  <span className="font-semibold mr-1.5" style={{ color: primaryCol }}>
                    [{latest.time}]
                  </span>
                  <span className="text-[#5b6676] mr-1.5">{latest.action}</span>
                  <span className={isLight ? 'text-zinc-700' : 'text-[#cfd8e3]'}>
                    {latest.detail}
                  </span>
                </span>
                <span className="tabular-nums shrink-0" style={{ color: secondaryCol }}>
                  {latest.metric}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      className={`h-dvh w-full flex flex-col overflow-hidden relative ${
        isLight ? 'bg-[#e9ecf1] text-zinc-900' : 'bg-[#040508] text-[#cfd8e3]'
      }`}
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

      {/* AI / OPS Unified Top Header */}
      <header
        className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 pt-[max(0.375rem,env(safe-area-inset-top))] border-b flex items-center justify-between gap-2 sm:gap-3 shrink-0 ${
          isLight ? 'border-zinc-300 bg-[#f4f5f7]' : 'border-[#161b26] bg-[#040508]'
        }`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileRailOpen(true)}
            aria-label="Open engine menu"
            className="xl:hidden min-h-[36px] min-w-[36px] flex items-center justify-center p-1 text-[#5b6676] hover:text-white cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div
            className={`font-mono text-[11px] sm:text-[12px] tracking-[0.14em] sm:tracking-[0.16em] whitespace-nowrap shrink-0 flex items-center gap-1.5 sm:gap-2 ${
              isLight ? 'text-zinc-950' : 'text-white'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowIntro(true)}
              title="Replay intro"
              className="inline-flex items-center gap-1.5 sm:gap-2 cursor-pointer hover:opacity-80 transition-opacity text-left"
            >
              <span style={{ color: primaryCol }}>&#9680;</span>
              <span className="truncate max-w-[110px] sm:max-w-none">{settings.brandTitle || 'AI / OPS'}</span>
            </button>
            <small className="hidden md:inline text-[10.5px] text-[#5b6676] tabular-nums tracking-[0.12em]">
              SESSION {sessionCode}
            </small>
          </div>
        </div>

        {/* Stage Engine Switcher + Mode Buttons (Desktop 1280px+) */}
        <nav className="hidden xl:flex items-center gap-1 overflow-x-auto no-scrollbar">
          <div
            className={`flex items-center border mr-1 shrink-0 ${
              isLight ? 'border-zinc-300 bg-white' : 'border-[#161b26] bg-[#080a10]'
            }`}
          >
            <button
              type="button"
              onClick={() => handleSwitchEngine('ops')}
              title="AI / OPS 13-Scene Shard Engine"
              className={`px-2 py-1 font-mono text-[10px] uppercase tracking-wider whitespace-nowrap cursor-pointer ${
                !isBrain3D
                  ? 'bg-white/15 text-white font-semibold'
                  : isLight
                    ? 'text-zinc-500 hover:text-zinc-900'
                    : 'text-[#5b6676] hover:text-white'
              }`}
              style={!isBrain3D && isLight ? { backgroundColor: '#18181b', color: '#fff' } : undefined}
            >
              OPS
            </button>
            <button
              type="button"
              onClick={() => handleSwitchEngine('brain3d')}
              title="Second Brain 3D Lab (10 WebGL Scenes)"
              className={`px-2 py-1 font-mono text-[10px] uppercase tracking-wider whitespace-nowrap cursor-pointer ${
                isBrain3D
                  ? 'bg-white/15 text-white font-semibold'
                  : isLight
                    ? 'text-zinc-500 hover:text-zinc-900'
                    : 'text-[#5b6676] hover:text-white'
              }`}
              style={isBrain3D && isLight ? { backgroundColor: '#18181b', color: '#fff' } : undefined}
            >
              3D LAB
            </button>
          </div>

          {isBrain3D
            ? BRAIN_3D_MODES.map((m) => {
                const active = settings.brain3dMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectBrainMode(m.id)}
                    title={`${m.title} (key ${m.shortcut})`}
                    className={`px-2 py-1 border font-mono text-[10px] tracking-[0.08em] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'text-black font-semibold'
                        : isLight
                          ? 'border-zinc-300 text-zinc-500 hover:text-zinc-950'
                          : 'border-[#161b26] text-[#5b6676] hover:text-white'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: m.color,
                            borderColor: m.color,
                            boxShadow: isLight ? 'none' : `0 0 12px ${m.color}`,
                          }
                        : undefined
                    }
                  >
                    {m.label.toUpperCase()}
                  </button>
                );
              })
            : AI_OPS_MODES.map((m) => {
                const active = settings.visualMode === m.id;
                const col = hslCol(m.h[0], 1, isLight ? 38 : 65);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMode(m.id)}
                    title={`${m.name} (key ${m.shortcut})`}
                    className={`px-2 py-1 border font-mono text-[10px] tracking-[0.1em] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'text-black font-semibold'
                        : isLight
                          ? 'border-zinc-300 text-zinc-500 hover:text-zinc-950'
                          : 'border-[#161b26] text-[#5b6676] hover:text-white'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: col,
                            borderColor: col,
                            boxShadow: isLight ? 'none' : `0 0 14px ${col}`,
                          }
                        : undefined
                    }
                  >
                    {m.key}
                  </button>
                );
              })}

          <button
            type="button"
            onClick={() => setAutoCycle((a) => !a)}
            title="Auto-cycle visualization modes every 9s"
            className={`px-2 py-1 border font-mono text-[10px] tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoCycle
                ? 'border-white/30 text-white bg-white/[0.06]'
                : isLight
                  ? 'border-zinc-300 text-zinc-500 hover:text-zinc-900'
                  : 'border-[#161b26] text-[#5b6676] hover:text-slate-300'
            }`}
          >
            AUTO
          </button>
        </nav>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <ModelSelector
            selectedModel={activeConversation.model}
            providerStatus={providerStatus}
            accent={settings.accent}
            onSelect={handleSelectModel}
          />
          <div className="hidden sm:block">
            <RoleSelector
              selectedRole={activeConversation.roleId}
              accent={settings.accent}
              onSelect={handleSelectRole}
            />
          </div>
          <ThreadSelector
            conversations={conversations}
            activeId={activeConversation.id}
            accent={settings.accent}
            onSelect={handleSelectThread}
            onNewThread={handleClearSession}
            onDeleteThread={handleDeleteThread}
          />
          <button
            type="button"
            onClick={handleExportHtml}
            title="Export interactive AI / OPS HTML with chat transcript"
            className={`hidden sm:inline-flex items-center gap-1 px-2 py-1.5 sm:py-1 border font-mono text-[10.5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isLight
                ? 'border-zinc-300 bg-white text-zinc-700 hover:text-zinc-950'
                : 'border-[#161b26] bg-[#080a10] text-[#cfd8e3] hover:text-white hover:border-white/25'
            }`}
          >
            <Download className="w-3 h-3" style={{ color: primaryCol }} />
            <span className="hidden xl:inline">HTML</span>
          </button>
          <button
            type="button"
            onClick={() =>
              isRightOpen ? setIsRightOpen(false) : openInspector('customize')
            }
            aria-label="Open Intelligence and Customize Drawer"
            className={`min-h-[34px] min-w-[34px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1.5 border transition-colors cursor-pointer shrink-0 ${
              isLight
                ? 'border-zinc-300 bg-white text-zinc-600 hover:text-zinc-950'
                : 'border-[#161b26] bg-[#080a10] text-[#5b6676] hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Phone & Tablet Horizontally Scrollable Engine & Mode Ribbon */}
      <nav
        aria-label="Visualization modes"
        className={`xl:hidden px-2.5 sm:px-3.5 py-1.5 border-b flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0 ${
          isLight ? 'border-zinc-300 bg-[#eff1f5]' : 'border-[#161b26] bg-[#05070c]'
        }`}
      >
        <div
          className={`flex items-center border shrink-0 mr-1 ${
            isLight ? 'border-zinc-300 bg-white' : 'border-[#161b26] bg-[#080a10]'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSwitchEngine('ops')}
            className={`min-h-[30px] px-2 py-1 font-mono text-[10px] uppercase whitespace-nowrap cursor-pointer ${
              !isBrain3D ? 'bg-white/15 text-white font-semibold' : 'text-[#5b6676]'
            }`}
          >
            OPS
          </button>
          <button
            type="button"
            onClick={() => handleSwitchEngine('brain3d')}
            className={`min-h-[30px] px-2 py-1 font-mono text-[10px] uppercase whitespace-nowrap cursor-pointer ${
              isBrain3D ? 'bg-white/15 text-white font-semibold' : 'text-[#5b6676]'
            }`}
          >
            3D
          </button>
        </div>

        <button
          type="button"
          onClick={() => setAutoCycle((a) => !a)}
          className={`min-h-[30px] px-2.5 py-1 border font-mono text-[10px] tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            autoCycle
              ? 'border-white/30 text-white bg-white/[0.08]'
              : isLight
                ? 'border-zinc-300 text-zinc-500 hover:text-zinc-900'
                : 'border-[#161b26] text-[#5b6676] hover:text-slate-300'
          }`}
        >
          AUTO
        </button>

        {isBrain3D
          ? BRAIN_3D_MODES.map((m) => {
              const active = settings.brain3dMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectBrainMode(m.id)}
                  className={`min-h-[30px] px-2.5 py-1 border font-mono text-[10px] tracking-[0.08em] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-black font-semibold'
                      : isLight
                        ? 'border-zinc-300 text-zinc-600 hover:text-zinc-950'
                        : 'border-[#161b26] text-[#5b6676] hover:text-white'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: m.color,
                          borderColor: m.color,
                          boxShadow: isLight ? 'none' : `0 0 10px ${m.color}`,
                        }
                      : undefined
                  }
                >
                  {m.label.toUpperCase()}
                </button>
              );
            })
          : AI_OPS_MODES.map((m) => {
              const active = settings.visualMode === m.id;
              const col = hslCol(m.h[0], 1, isLight ? 38 : 65);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMode(m.id)}
                  className={`min-h-[30px] px-2.5 py-1 border font-mono text-[10px] tracking-[0.1em] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-black font-semibold'
                      : isLight
                        ? 'border-zinc-300 text-zinc-600 hover:text-zinc-950'
                        : 'border-[#161b26] text-[#5b6676] hover:text-white'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: col,
                          borderColor: col,
                          boxShadow: isLight ? 'none' : `0 0 10px ${col}`,
                        }
                      : undefined
                  }
                >
                  {m.key}
                </button>
              );
            })}
      </nav>

      {/* Main Combined Viewport */}
      {settings.canvasSplit === 'backdrop' ? (
        <div className="flex-1 min-h-0 relative overflow-hidden flex flex-col">
          <div className="absolute inset-0">{activeStageElement}</div>

          <div className="mt-auto relative z-20 flex flex-col h-[74%] sm:h-[66%] min-h-[280px] border-t border-[#161b26] bg-[#040508]/92">
            <AiOpsTriStrip
              mode={settings.visualMode}
              tick={telemetryTick}
              isStreaming={isStreaming}
              lightTheme={false}
            />
            <AiOpsKpiStrip
              mode={settings.visualMode}
              tick={telemetryTick}
              isStreaming={isStreaming}
              estTokens={estTokens}
              lastLatency={lastLatency}
              costStr={costStr}
              messageCount={activeConversation.messages.length}
              lightTheme={false}
            />

            <div className="px-2.5 sm:px-3 py-1 border-b border-[#161b26] bg-[#040508] flex items-center justify-between gap-2 font-mono text-[9.5px] text-[#5b6676] shrink-0">
              <span className="truncate">
                DECK · {isBrain3D ? activeBrainMeta.key : activeModeMeta.key} · {activeRole.name.split(' ')[1] || activeRole.name}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setTelemetryView(showSwarmDeck ? 'grid16' : 'swarmDeck')
                  }
                  title="Switch Telemetry Deck (16-Grid / Second Brain Swarm Deck)"
                  className="hidden sm:inline-flex px-2 py-0.5 border border-[#161b26] bg-[#080a10] text-slate-300 hover:text-white uppercase cursor-pointer whitespace-nowrap"
                >
                  {showSwarmDeck ? 'Swarm Deck' : '16-Grid'}
                </button>
                <div className="flex items-center border border-[#161b26] bg-[#080a10] shrink-0">
                  {(['split', 'chat', 'telemetry'] as const).map((viewOpt) => {
                    const isPhoneChatFallback = viewOpt === 'chat' && deckMode === 'split';
                    const active = deckMode === viewOpt;
                    return (
                      <button
                        key={viewOpt}
                        type="button"
                        onClick={() => setDeckMode(viewOpt)}
                        className={`px-2.5 md:px-2 py-1 md:py-0.5 uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                          viewOpt === 'split' ? 'hidden md:inline-flex' : ''
                        } ${
                          active
                            ? 'text-black font-semibold'
                            : isPhoneChatFallback
                              ? 'bg-white/15 text-white font-semibold md:bg-transparent md:text-[#5b6676] md:font-normal'
                              : 'text-[#5b6676] hover:text-white'
                        }`}
                        style={active ? { backgroundColor: primaryCol } : undefined}
                      >
                        {viewOpt === 'telemetry' ? (showSwarmDeck ? 'Swarm' : '16-Grid') : viewOpt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
              <div
                className={`min-h-0 flex flex-col overflow-hidden md:border-r border-[#161b26] ${
                  deckMode === 'telemetry'
                    ? 'hidden'
                    : deckMode === 'chat'
                      ? 'col-span-1 md:col-span-12'
                      : 'col-span-1 md:col-span-6'
                }`}
              >
                {chatPanel}
              </div>
              <div
                className={`min-h-0 overflow-y-auto ${
                  deckMode === 'chat'
                    ? 'hidden'
                    : deckMode === 'telemetry'
                      ? 'col-span-1 md:col-span-12'
                      : 'hidden md:block md:col-span-6'
                }`}
              >
                {activeTelemetryElement}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col overflow-y-auto">
          {(showStage || settings.canvasSplit === 'full') && (
            <>
              <section
                className={`w-full border-b shrink-0 overflow-hidden ${stageHeightClass} ${
                  isLight ? 'border-zinc-300' : 'border-[#161b26]'
                }`}
              >
                {activeStageElement}
              </section>

              <AiOpsTriStrip
                mode={settings.visualMode}
                tick={telemetryTick}
                isStreaming={isStreaming}
                lightTheme={settings.lightTheme}
              />
            </>
          )}

          <AiOpsKpiStrip
            mode={settings.visualMode}
            tick={telemetryTick}
            isStreaming={isStreaming}
            estTokens={estTokens}
            lastLatency={lastLatency}
            costStr={costStr}
            messageCount={activeConversation.messages.length}
            lightTheme={settings.lightTheme}
          />

          {/* View Bar for Phone/Tablet & Focus Switching */}
          <div
            className={`px-2.5 sm:px-3 py-1 border-b flex items-center justify-between gap-2 font-mono text-[9.5px] shrink-0 ${
              isLight
                ? 'border-zinc-300 bg-[#eff1f5] text-zinc-600'
                : 'border-[#161b26] bg-[#040508] text-[#5b6676]'
            }`}
          >
            <span className="truncate">
              <span className="sm:hidden">
                DECK · {isBrain3D ? activeBrainMeta.key : activeModeMeta.key} · {activeRole.name.split(' ')[1] || activeRole.name}
              </span>
              <span className="hidden sm:inline">
                DECK · {isBrain3D ? activeBrainMeta.title : activeModeMeta.name} · {activeRole.name}
              </span>
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setTelemetryView(showSwarmDeck ? 'grid16' : 'swarmDeck')
                }
                title="Switch Telemetry View (Swarm Deck vs 16-Grid)"
                className={`hidden sm:inline-flex items-center px-2 py-0.5 border font-mono text-[9.5px] uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                  isLight
                    ? 'border-zinc-300 bg-white text-zinc-700 hover:text-zinc-950'
                    : 'border-[#161b26] bg-[#080a10] text-slate-300 hover:text-white'
                }`}
              >
                {showSwarmDeck ? 'Deck: Swarm' : 'Deck: 16-Grid'}
              </button>

              <button
                type="button"
                onClick={() => setShowStage((s) => !s)}
                title={showStage ? 'Collapse visual stage for extra workspace room' : 'Show visual stage'}
                className={`lg:hidden inline-flex items-center gap-1 px-2 py-1 sm:py-0.5 border font-mono text-[9.5px] uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                  isLight
                    ? 'border-zinc-300 bg-white text-zinc-700'
                    : 'border-[#161b26] bg-[#080a10] text-slate-300'
                }`}
              >
                {showStage ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                <span>{showStage ? 'Hide' : 'Show'}</span>
              </button>

              <div
                className={`flex items-center border ${
                  isLight ? 'border-zinc-300 bg-white' : 'border-[#161b26] bg-[#080a10]'
                }`}
              >
                {(['split', 'chat', 'telemetry'] as const).map((viewOpt) => {
                  const isPhoneChatFallback = viewOpt === 'chat' && deckMode === 'split';
                  const active = deckMode === viewOpt;
                  return (
                    <button
                      key={viewOpt}
                      type="button"
                      onClick={() => setDeckMode(viewOpt)}
                      className={`px-2.5 md:px-2 py-1 md:py-0.5 uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                        viewOpt === 'split' ? 'hidden md:inline-flex' : ''
                      } ${
                        active
                          ? 'text-black font-semibold'
                          : isPhoneChatFallback
                            ? isLight
                              ? 'bg-zinc-900 text-white font-semibold md:bg-transparent md:text-zinc-500 md:font-normal'
                              : 'bg-white/15 text-white font-semibold md:bg-transparent md:text-[#5b6676] md:font-normal'
                            : isLight
                              ? 'text-zinc-500 hover:text-zinc-900'
                              : 'text-[#5b6676] hover:text-white'
                      }`}
                      style={active ? { backgroundColor: primaryCol } : undefined}
                    >
                      {viewOpt === 'telemetry' ? (showSwarmDeck ? 'Swarm' : '16-Grid') : viewOpt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <section className="shrink-0 min-h-[380px] md:min-h-[440px] grid grid-cols-1 md:grid-cols-12">
            <div
              className={`h-[380px] md:h-auto md:min-h-[440px] flex flex-col overflow-hidden ${
                deckMode === 'telemetry'
                  ? 'hidden'
                  : deckMode === 'chat'
                    ? 'col-span-1 md:col-span-12'
                    : `col-span-1 md:col-span-6 md:border-r ${
                        isLight ? 'md:border-zinc-300' : 'md:border-[#161b26]'
                      }`
              }`}
            >
              {chatPanel}
            </div>

            <div
              className={`min-h-[320px] md:min-h-[440px] ${
                deckMode === 'chat'
                  ? 'hidden'
                  : deckMode === 'telemetry'
                    ? 'col-span-1 md:col-span-12'
                    : 'hidden md:block md:col-span-6'
              }`}
            >
              {activeTelemetryElement}
            </div>
          </section>
        </div>
      )}

      <AiOpsTicker tick={telemetryTick} lightTheme={settings.lightTheme} />

      {/* Unified Chat Prompt Composer */}
      <div
        className={`px-2.5 sm:px-3 py-1.5 sm:py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] border-t shrink-0 z-20 ${
          isLight ? 'border-zinc-300 bg-[#f4f5f7]' : 'border-[#161b26] bg-[#040508]'
        }`}
      >
        {attachments.length > 0 && (
          <div className="pb-1.5 flex flex-wrap gap-1.5">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 border border-[#161b26] bg-[#080a10] font-mono text-[9.5px]"
              >
                <span className="truncate max-w-[110px] text-slate-200">{att.name}</span>
                <span className="text-[#5b6676] tabular-nums">{formatBytes(att.size)}</span>
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                  className="text-[#5b6676] hover:text-white cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div
          className={`flex items-center gap-1.5 sm:gap-2 border px-2.5 py-1.5 transition-colors ${
            isLight ? 'bg-white border-zinc-300' : 'bg-[#080a10]'
          }`}
          style={{ borderColor: isLight ? undefined : `${primaryCol}55` }}
        >
          <span className="font-mono text-xs font-bold shrink-0" style={{ color: primaryCol }}>
            &gt;
          </span>
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onFocus={() => {
              if (panelView === 'log') setPanelView('chat');
              if (deckMode === 'telemetry') setDeckMode('split');
            }}
            onChange={(e) => {
              const val = e.target.value;
              setInput(val);
              if (panelView === 'comms') {
                const now = Date.now();
                if (val.trim()) {
                  if (now - lastTypingEmitRef.current > 900) {
                    lastTypingEmitRef.current = now;
                    emitPeerTyping(true);
                  }
                  if (typingTimeoutRef.current !== null) {
                    window.clearTimeout(typingTimeoutRef.current);
                  }
                  typingTimeoutRef.current = window.setTimeout(() => {
                    emitPeerTyping(false);
                    typingTimeoutRef.current = null;
                  }, 1800);
                } else {
                  emitPeerTyping(false);
                }
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSendMessage();
              }
            }}
            placeholder={
              panelView === 'comms'
                ? `Text #${peerRoom} as ${peerHandle}...`
                : `Message ${activeModelMeta.shortLabel} (${isBrain3D ? activeBrainMeta.key : activeModeMeta.key})...`
            }
            className={`flex-1 bg-transparent font-mono text-[16px] sm:text-xs focus:outline-none resize-none max-h-[96px] py-0.5 ${
              isLight
                ? 'text-zinc-950 placeholder:text-zinc-400'
                : 'text-white placeholder:text-[#5b6676]'
            }`}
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
          {panelView !== 'comms' && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach file"
              title="Attach file or image"
              className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1 text-[#5b6676] hover:text-white cursor-pointer shrink-0"
            >
              <Paperclip className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          )}

          {panelView !== 'comms' && isStreaming ? (
            <button
              type="button"
              onClick={() => abortControllerRef.current?.abort()}
              aria-label="Stop generating"
              className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1 px-3 sm:px-2.5 py-1.5 sm:py-1 bg-white text-black font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer shrink-0 whitespace-nowrap"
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
              className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1 px-3 sm:px-2.5 py-1.5 sm:py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-black disabled:bg-white/10 disabled:text-[#5b6676] cursor-pointer shrink-0 whitespace-nowrap transition-colors"
              style={canSend ? { backgroundColor: primaryCol } : undefined}
            >
              <span>Send</span>
              <ArrowUp className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Phone & Tablet Navigation Drawer */}
      {isMobileRailOpen && (
        <div className="fixed inset-0 z-50 xl:hidden flex">
          <div className="fixed inset-0 bg-black/80" onClick={() => setIsMobileRailOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] h-full bg-[#040508] border-r border-[#161b26] p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between font-mono text-xs text-white">
              <span>STAGE &amp; ENGINE</span>
              <button
                type="button"
                onClick={() => setIsMobileRailOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1 text-[#5b6676] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 border border-[#161b26] bg-[#080a10]">
              <button
                type="button"
                onClick={() => handleSwitchEngine('ops')}
                className={`min-h-[34px] font-mono text-[10.5px] uppercase cursor-pointer ${
                  !isBrain3D ? 'bg-white/15 text-white font-semibold' : 'text-[#5b6676]'
                }`}
              >
                OPS · 13
              </button>
              <button
                type="button"
                onClick={() => handleSwitchEngine('brain3d')}
                className={`min-h-[34px] font-mono text-[10.5px] uppercase cursor-pointer ${
                  isBrain3D ? 'bg-white/15 text-white font-semibold' : 'text-[#5b6676]'
                }`}
              >
                3D LAB · 10
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {isBrain3D
                ? BRAIN_3D_MODES.map((m) => {
                    const active = settings.brain3dMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          handleSelectBrainMode(m.id);
                          setIsMobileRailOpen(false);
                        }}
                        className={`min-h-[38px] px-2 py-1.5 border font-mono text-[10.5px] cursor-pointer ${
                          active ? 'text-black font-semibold' : 'border-[#161b26] text-[#5b6676]'
                        }`}
                        style={active ? { backgroundColor: m.color, borderColor: m.color } : undefined}
                      >
                        {m.label.toUpperCase()}
                      </button>
                    );
                  })
                : AI_OPS_MODES.map((m) => {
                    const active = settings.visualMode === m.id;
                    const col = hslCol(m.h[0]);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          handleSelectMode(m.id);
                          setIsMobileRailOpen(false);
                        }}
                        className={`min-h-[38px] px-2 py-1.5 border font-mono text-[10.5px] cursor-pointer ${
                          active ? 'text-black font-semibold' : 'border-[#161b26] text-[#5b6676]'
                        }`}
                        style={active ? { backgroundColor: col, borderColor: col } : undefined}
                      >
                        {m.key}
                      </button>
                    );
                  })}
            </div>
            <div className="pt-2 border-t border-[#161b26] space-y-2">
              <div className="font-mono text-[10px] text-[#5b6676]">TELEMETRY DECK</div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setTelemetryView('grid16');
                    setDeckMode('telemetry');
                    setIsMobileRailOpen(false);
                  }}
                  className={`min-h-[34px] border font-mono text-[10px] uppercase cursor-pointer ${
                    !showSwarmDeck ? 'border-white/40 bg-white/15 text-white' : 'border-[#161b26] text-[#5b6676]'
                  }`}
                >
                  16-Grid
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTelemetryView('swarmDeck');
                    setDeckMode('telemetry');
                    setIsMobileRailOpen(false);
                  }}
                  className={`min-h-[34px] border font-mono text-[10px] uppercase cursor-pointer ${
                    showSwarmDeck ? 'border-white/40 bg-white/15 text-white' : 'border-[#161b26] text-[#5b6676]'
                  }`}
                >
                  Swarm Deck
                </button>
              </div>
            </div>
            <div className="pt-2 border-t border-[#161b26] space-y-2">
              <div className="font-mono text-[10px] text-[#5b6676]">OPERATOR ROLE</div>
              <RoleSelector
                selectedRole={activeConversation.roleId}
                accent={settings.accent}
                align="left"
                fullWidth
                onSelect={(r) => {
                  handleSelectRole(r);
                  setIsMobileRailOpen(false);
                }}
              />
            </div>
            <div className="pt-2 border-t border-[#161b26] space-y-2">
              <div className="font-mono text-[10px] text-[#5b6676]">VIEWPORT &amp; EXPORT</div>
              <div className="grid grid-cols-2 gap-1">
                {(['split', 'full', 'backdrop', 'compact'] as const).map((splitOpt) => (
                  <button
                    key={splitOpt}
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({ ...prev, canvasSplit: splitOpt }))
                    }
                    className={`min-h-[36px] px-1.5 py-1 border font-mono text-[10px] uppercase cursor-pointer ${
                      settings.canvasSplit === splitOpt
                        ? 'border-white/40 bg-white/15 text-white'
                        : 'border-[#161b26] text-[#5b6676]'
                    }`}
                  >
                    {splitOpt}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  handleExportHtml();
                  setIsMobileRailOpen(false);
                }}
                className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#161b26] bg-[#080a10] font-mono text-[11px] text-[#cfd8e3] hover:text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" style={{ color: primaryCol }} />
                <span>Export AI / OPS HTML</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Intelligence / Customize Drawer */}
      {isRightOpen && (
        <div className="fixed inset-0 z-40 flex justify-end pointer-events-none">
          <div
            className="fixed inset-0 bg-black/70 pointer-events-auto lg:bg-black/40"
            onClick={() => setIsRightOpen(false)}
          />
          <div className="relative z-10 h-full w-full sm:w-auto pointer-events-auto flex shadow-2xl">
            <IntelligencePanel
              activeTab={rightTab}
              onTabChange={setRightTab}
              draft={intelDraft}
              onDraftChange={setIntelDraft}
              onSendToChat={(text) => {
                setInput(text);
                textareaRef.current?.focus();
              }}
              latestAssistantText={latestAssistantText}
              settings={settings}
              onSettingsChange={setSettings}
              onExportHtml={handleExportHtml}
              accent={settings.accent}
              onClose={() => setIsRightOpen(false)}
            />
          </div>
        </div>
      )}
      {showIntro && (
        <IntroSplash
          brandTitle={settings.brandTitle || 'AI / OPS'}
          onFinish={() => setShowIntro(false)}
        />
      )}
    </div>
  );
}
