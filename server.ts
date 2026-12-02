import 'dotenv/config';
import http from 'http';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, ThinkingLevel, Type, type Content, type Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GEMINI_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);
const OPENAI_MODELS = new Set(['gpt-4o', 'gpt-4.1-mini', 'o3-mini']);
const ANTHROPIC_MODELS = new Set([
  'claude-sonnet-4-5',
  'claude-3-7-sonnet-latest',
  'claude-3-5-haiku-latest',
]);

function getGeminiAI(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractReadableMessage(raw: string): string {
  let current = raw.trim();
  for (let i = 0; i < 3; i++) {
    if (current.startsWith('{')) {
      try {
        const parsed = JSON.parse(current) as { error?: { message?: string }; message?: string };
        const next = parsed?.error?.message || parsed?.message;
        if (typeof next === 'string' && next.trim()) {
          current = next.trim();
          continue;
        }
      } catch {
        break;
      }
    }
    break;
  }
  return current;
}

function isTransientProviderError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /503|UNAVAILABLE|Service Unavailable|high demand|overloaded|ECONNRESET|ETIMEDOUT|429/i.test(
    msg
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withGeminiFallback<T>(
  primaryModel: string,
  task: (modelToUse: string) => Promise<T>
): Promise<{ result: T; modelUsed: string }> {
  const secondaryModel =
    primaryModel === 'gemini-3.1-flash-lite' ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite';
  const sequence = [primaryModel, secondaryModel, secondaryModel];

  let lastErr: unknown;
  for (let i = 0; i < sequence.length; i++) {
    const modelCandidate = sequence[i];
    try {
      const result = await task(modelCandidate);
      return { result, modelUsed: modelCandidate };
    } catch (err) {
      lastErr = err;
      if (!isTransientProviderError(err)) {
        throw err;
      }
      if (i < sequence.length - 1) {
        await sleep(250);
      }
    }
  }
  throw lastErr;
}

function formatErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    const msg = extractReadableMessage(err.message || 'Unknown AI API error');
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
      return 'Invalid or missing API key. Please verify your key in Settings > Secrets.';
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      return 'Rate limit or quota exceeded. Please wait a moment and try again.';
    }
    if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
      return 'Model is temporarily experiencing high demand. Please retry in a moment or switch to Flash Lite.';
    }
    return msg;
  }
  return 'An unexpected error occurred while communicating with the AI provider.';
}

interface IncomingAttachment {
  name: string;
  mimeType: string;
  dataBase64: string;
}

interface IncomingMessage {
  role: 'user' | 'model';
  content: string;
  attachments?: IncomingAttachment[];
}

function buildGeminiParts(text: string, attachments?: IncomingAttachment[]): Part[] {
  const parts: Part[] = [];
  if (attachments && attachments.length > 0) {
    for (const att of attachments) {
      if (att.dataBase64 && att.mimeType) {
        if (att.mimeType.startsWith('image/') || att.mimeType === 'application/pdf') {
          parts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.dataBase64,
            },
          });
        } else {
          try {
            const decoded = Buffer.from(att.dataBase64, 'base64').toString('utf-8');
            parts.push({
              text: `[Attached file: ${att.name}]\n\`\`\`\n${decoded.slice(0, 50000)}\n\`\`\``,
            });
          } catch {
            parts.push({
              inlineData: {
                mimeType: att.mimeType,
                data: att.dataBase64,
              },
            });
          }
        }
      }
    }
  }
  if (text.trim().length > 0 || parts.length === 0) {
    parts.push({ text });
  }
  return parts;
}

function initSSE(res: Response) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
}

async function streamOpenAI(
  req: Request,
  res: Response,
  model: string,
  messages: IncomingMessage[],
  systemInstruction: string
) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    res.status(400).json({
      error:
        'OPENAI_API_KEY is not configured in Settings > Secrets. Select a Gemini model or add OPENAI_API_KEY to use ChatGPT models.',
    });
    return;
  }

  const openAiMessages = [
    ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
    ...messages.map((m) => {
      const textParts: string[] = [];
      const contentArray: Array<
        | { type: 'text'; text: string }
        | { type: 'image_url'; image_url: { url: string } }
      > = [];

      if (m.attachments) {
        for (const att of m.attachments) {
          if (att.mimeType.startsWith('image/') && att.dataBase64) {
            contentArray.push({
              type: 'image_url',
              image_url: { url: `data:${att.mimeType};base64,${att.dataBase64}` },
            });
          } else if (att.dataBase64) {
            const decoded = Buffer.from(att.dataBase64, 'base64').toString('utf-8');
            textParts.push(`[Attached file: ${att.name}]\n\`\`\`\n${decoded.slice(0, 50000)}\n\`\`\``);
          }
        }
      }

      if (m.content) textParts.push(m.content);

      if (contentArray.length > 0) {
        if (textParts.length > 0) {
          contentArray.unshift({ type: 'text', text: textParts.join('\n\n') });
        }
        return {
          role: m.role === 'model' ? 'assistant' : 'user',
          content: contentArray,
        };
      }

      return {
        role: m.role === 'model' ? 'assistant' : 'user',
        content: textParts.join('\n\n') || ' ',
      };
    }),
  ];

  const abortController = new AbortController();
  const handleClose = () => {
    if (!res.writableFinished) abortController.abort();
  };
  res.on('close', handleClose);

  try {
    const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: openAiMessages,
        stream: true,
      }),
      signal: abortController.signal,
    });

    if (!upstream.ok || !upstream.body) {
      const errText = await upstream.text().catch(() => '');
      const clean = extractReadableMessage(errText) || upstream.statusText;
      res.status(upstream.status || 500).json({
        error: `OpenAI API error (${upstream.status}): ${clean}`,
      });
      return;
    }

    initSSE(res);
    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (!abortController.signal.aborted && !res.writableEnded) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data: ')) continue;
        const dataStr = trimmed.slice(6);
        if (dataStr === '[DONE]') continue;
        try {
          const json = JSON.parse(dataStr);
          const delta = json.choices?.[0]?.delta?.content;
          if (delta && !res.writableEnded) {
            res.write(`data: ${JSON.stringify({ text: delta })}\n\n`);
          }
        } catch {
          // Ignore partial chunk
        }
      }
    }

    if (!res.writableEnded) {
      res.write('data: [DONE]\n\n');
      res.end();
    }
  } finally {
    res.off('close', handleClose);
  }
}

async function streamAnthropic(
  req: Request,
  res: Response,
  model: string,
  messages: IncomingMessage[],
  systemInstruction: string
) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(400).json({
      error:
        'ANTHROPIC_API_KEY is not configured in Settings > Secrets. Select a Gemini model or add ANTHROPIC_API_KEY to use Claude models.',
    });
    return;
  }

  const anthropicMessages = messages.map((m) => {
    const blocks: Array<
      | { type: 'text'; text: string }
      | {
          type: 'image';
          source: { type: 'base64'; media_type: string; data: string };
        }
    > = [];

    if (m.attachments) {
      for (const att of m.attachments) {
        if (att.mimeType.startsWith('image/') && att.dataBase64) {
          blocks.push({
            type: 'image',
            source: {
              type: 'base64',
              media_type: att.mimeType,
              data: att.dataBase64,
            },
          });
        } else if (att.dataBase64) {
          const decoded = Buffer.from(att.dataBase64, 'base64').toString('utf-8');
          blocks.push({
            type: 'text',
            text: `[Attached file: ${att.name}]\n\`\`\`\n${decoded.slice(0, 50000)}\n\`\`\``,
          });
        }
      }
    }
    if (m.content) {
      blocks.push({ type: 'text', text: m.content });
    }
    if (blocks.length === 0) {
      blocks.push({ type: 'text', text: ' ' });
    }

    return {
      role: m.role === 'model' ? 'assistant' : 'user',
      content: blocks,
    };
  });

  const abortController = new AbortController();
  const handleClose = () => {
    if (!res.writableFinished) abortController.abort();
  };
  res.on('close', handleClose);

  try {
    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        system: systemInstruction || undefined,
        messages: anthropicMessages,
        stream: true,
      }),
      signal: abortController.signal,
    });

    if (!upstream.ok || !upstream.body) {
      const errText = await upstream.text().catch(() => '');
      const clean = extractReadableMessage(errText) || upstream.statusText;
      res.status(upstream.status || 500).json({
        error: `Anthropic API error (${upstream.status}): ${clean}`,
      });
      return;
    }

    initSSE(res);
    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (!abortController.signal.aborted && !res.writableEnded) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data: ')) continue;
        const dataStr = trimmed.slice(6);
        try {
          const json = JSON.parse(dataStr);
          if (json.type === 'content_block_delta' && json.delta?.text && !res.writableEnded) {
            res.write(`data: ${JSON.stringify({ text: json.delta.text })}\n\n`);
          }
        } catch {
          // Ignore non-JSON lines
        }
      }
    }

    if (!res.writableEnded) {
      res.write('data: [DONE]\n\n');
      res.end();
    }
  } finally {
    res.off('close', handleClose);
  }
}

async function startServer() {
  const app = express();
  const port = 3000;

  app.use(express.json({ limit: '20mb' }));

  // Check which server-side AI provider secrets are available
  app.get('/api/providers', (_req: Request, res: Response) => {
    res.json({
      gemini: Boolean(process.env.GEMINI_API_KEY),
      openai: Boolean(process.env.OPENAI_API_KEY),
      anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
    });
  });

  // Streaming multi-turn chat endpoint supporting Gemini, OpenAI, and Anthropic
  app.post('/api/chat/stream', async (req: Request, res: Response) => {
    let clientClosed = false;
    const onClose = () => {
      if (!res.writableFinished) clientClosed = true;
    };
    res.on('close', onClose);

    try {
      const { messages, systemInstruction, model: requestedModel } = req.body as {
        messages: IncomingMessage[];
        systemInstruction?: string;
        model?: string;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'At least one message is required.' });
        return;
      }

      const model = requestedModel || 'gemini-4-hydrogen';
      const resolvedSystem =
        systemInstruction ||
        'You are an operator-grade AI command assistant. Deliver crisp, structured responses using Markdown.';

      if (OPENAI_MODELS.has(model)) {
        await streamOpenAI(req, res, model, messages, resolvedSystem);
        return;
      }

      if (ANTHROPIC_MODELS.has(model)) {
        await streamAnthropic(req, res, model, messages, resolvedSystem);
        return;
      }

      const geminiModel = GEMINI_MODELS.has(model) ? model : 'gemini-4-hydrogen';
      const ai = getGeminiAI();

      const historyMessages = messages.slice(0, -1);
      const latestMessage = messages[messages.length - 1];

      const history: Content[] = historyMessages.map((msg) => ({
        role: msg.role === 'model' ? 'model' : 'user',
        parts: buildGeminiParts(msg.content || '', msg.attachments),
      }));

      const latestParts = buildGeminiParts(latestMessage?.content || '', latestMessage?.attachments);

      const { result: startedStream } = await withGeminiFallback(geminiModel, async (modelToUse) => {
        const chat = ai.chats.create({
          model: modelToUse,
          history,
          config: {
            systemInstruction: resolvedSystem,
            ...(modelToUse === 'gemini-3.1-flash-lite'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        });
        const stream = await chat.sendMessageStream({ message: latestParts });
        const iterator = stream[Symbol.asyncIterator]();
        const firstStep = await iterator.next();
        return { firstStep, iterator };
      });

      if (clientClosed) {
        await (startedStream.iterator as any).return?.().catch(() => {});
        return;
      }

      initSSE(res);

      if (!startedStream.firstStep.done && startedStream.firstStep.value?.text) {
        res.write(`data: ${JSON.stringify({ text: startedStream.firstStep.value.text })}\n\n`);
      }

      while (!clientClosed && !res.writableEnded) {
        const step = await startedStream.iterator.next();
        if (step.done) break;
        const text = step.value?.text;
        if (text && !clientClosed && !res.writableEnded) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      if (clientClosed) {
        await (startedStream.iterator as any).return?.().catch(() => {});
        return;
      }

      if (!res.writableEnded) {
        res.write('data: [DONE]\n\n');
        res.end();
      }
    } catch (err) {
      if (clientClosed) return;
      const errorMessage = formatErrorMessage(err);
      if (!res.headersSent) {
        res.status(500).json({ error: errorMessage });
      } else if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ error: errorMessage })}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
      }
    } finally {
      res.off('close', onClose);
    }
  });

  // Fast conversation title generation using gemini-3.1-flash-lite with fallback
  app.post('/api/title', async (req: Request, res: Response) => {
    try {
      const { prompt } = req.body as { prompt?: string };
      if (!prompt || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }

      const ai = getGeminiAI();
      const { result: response } = await withGeminiFallback('gemini-3.1-flash-lite', (modelToUse) =>
        ai.models.generateContent({
          model: modelToUse,
          contents: `Generate a concise 3 to 5 word title for a conversation starting with this user message. Return ONLY the plain title with no quotes, punctuation at the end, or prefixes.\n\nMessage: ${prompt.slice(0, 600)}`,
          config:
            modelToUse === 'gemini-3.1-flash-lite'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }
              : undefined,
        })
      );

      const title = (response.text || 'New Session').trim().replace(/^["']|["']$/g, '');
      res.json({ title: title || 'New Session' });
    } catch (err) {
      res.status(500).json({ error: formatErrorMessage(err) });
    }
  });

  // Gemini Intelligence content analysis & editing endpoint with 503 fallback
  app.post('/api/intelligence', async (req: Request, res: Response) => {
    try {
      const { content, action, tone } = req.body as {
        content?: string;
        action?: 'summarize' | 'critique' | 'rewrite' | 'extract';
        tone?: 'concise' | 'executive' | 'technical' | 'friendly';
      };

      if (!content || !content.trim()) {
        res.status(400).json({ error: 'Please provide text content to analyze or edit.' });
        return;
      }

      const ai = getGeminiAI();

      if (action === 'summarize') {
        const { result: response } = await withGeminiFallback('gemini-3.1-flash-lite', (modelToUse) =>
          ai.models.generateContent({
            model: modelToUse,
            contents: `Analyze and summarize the following content clearly.\n\nContent:\n${content}`,
            config: {
              ...(modelToUse === 'gemini-3.1-flash-lite'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  summary: { type: Type.STRING },
                  keyTakeaway: { type: Type.STRING },
                  keyPoints: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['summary', 'keyTakeaway', 'keyPoints'],
              },
            },
          })
        );
        const parsed = JSON.parse((response.text || '{}').trim());
        res.json({ action: 'summarize', ...parsed });
        return;
      }

      if (action === 'critique') {
        const { result: response } = await withGeminiFallback('gemini-4-hydrogen', (modelToUse) =>
          ai.models.generateContent({
            model: modelToUse,
            contents: `Review the following content thoroughly. Identify what works well, what could be sharper or clearer, and provide an improved revised version.\n\nContent:\n${content}`,
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                  improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
                  revisedVersion: { type: Type.STRING },
                },
                required: ['strengths', 'improvements', 'revisedVersion'],
              },
            },
          })
        );
        const parsed = JSON.parse((response.text || '{}').trim());
        res.json({ action: 'critique', ...parsed });
        return;
      }

      if (action === 'rewrite') {
        const targetTone = tone || 'concise';
        const { result: response } = await withGeminiFallback('gemini-4-hydrogen', (modelToUse) =>
          ai.models.generateContent({
            model: modelToUse,
            contents: `Rewrite the following content in a ${targetTone} tone while preserving every factual detail and core meaning.\n\nContent:\n${content}`,
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  rewrittenText: { type: Type.STRING },
                  changeSummary: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['rewrittenText', 'changeSummary'],
              },
            },
          })
        );
        const parsed = JSON.parse((response.text || '{}').trim());
        res.json({ action: 'rewrite', ...parsed });
        return;
      }

      if (action === 'extract') {
        const { result: response } = await withGeminiFallback('gemini-4-hydrogen', (modelToUse) =>
          ai.models.generateContent({
            model: modelToUse,
            contents: `Extract structured intelligence from the following content: a brief summary, actionable next steps with priority (High, Medium, Low), and key entities (people, tools, concepts, organizations).\n\nContent:\n${content}`,
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  summary: { type: Type.STRING },
                  actionItems: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        task: { type: Type.STRING },
                        priority: { type: Type.STRING },
                      },
                      required: ['task', 'priority'],
                    },
                  },
                  entities: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        category: { type: Type.STRING },
                      },
                      required: ['name', 'category'],
                    },
                  },
                },
                required: ['summary', 'actionItems', 'entities'],
              },
            },
          })
        );
        const parsed = JSON.parse((response.text || '{}').trim());
        res.json({ action: 'extract', ...parsed });
        return;
      }

      res.status(400).json({ error: 'Unsupported intelligence action.' });
    } catch (err) {
      res.status(500).json({ error: formatErrorMessage(err) });
    }
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  interface ServerPeerInfo {
    clientId: string;
    handle: string;
    joinedAt: number;
  }

  interface ServerPeerMessage {
    id: string;
    room: string;
    senderId: string;
    senderHandle: string;
    text: string;
    createdAt: number;
  }

  interface SocketSession {
    room: string;
    clientId: string;
    handle: string;
    joinedAt: number;
  }

  const MAX_MESSAGES_PER_ROOM = 200;
  const MAX_ROOMS = 100;
  const roomMessages = new Map<string, ServerPeerMessage[]>();
  const roomPeers = new Map<string, Map<WebSocket, SocketSession>>();

  const sanitizeRoomId = (raw: unknown): string => {
    if (typeof raw !== 'string') return 'ops-main';
    const cleaned = raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    return cleaned || 'ops-main';
  };

  const sanitizeHandle = (raw: unknown): string => {
    if (typeof raw !== 'string') return 'OPERATOR';
    const cleaned = raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 24);
    return cleaned || 'OPERATOR';
  };

  const sanitizeId = (raw: unknown, fallbackPrefix: string): string => {
    if (typeof raw !== 'string') return `${fallbackPrefix}-${Date.now()}`;
    const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    return cleaned || `${fallbackPrefix}-${Date.now()}`;
  };

  const getRoomPeerList = (room: string): ServerPeerInfo[] => {
    const map = roomPeers.get(room);
    if (!map) return [];
    const byClient = new Map<string, ServerPeerInfo>();
    for (const s of map.values()) {
      byClient.set(s.clientId, {
        clientId: s.clientId,
        handle: s.handle,
        joinedAt: s.joinedAt,
      });
    }
    return Array.from(byClient.values());
  };

  const broadcastToRoom = (room: string, payload: unknown, excludeWs?: WebSocket) => {
    const map = roomPeers.get(room);
    if (!map) return;
    const raw = JSON.stringify(payload);
    for (const peerWs of map.keys()) {
      if (peerWs === excludeWs) continue;
      if (peerWs.readyState === WebSocket.OPEN) {
        peerWs.send(raw);
      }
    }
  };

  const leaveCurrentRoom = (ws: WebSocket, current: SocketSession | null) => {
    if (!current) return;
    const peersMap = roomPeers.get(current.room);
    if (!peersMap) return;
    peersMap.delete(ws);
    broadcastToRoom(current.room, {
      type: 'typing:update',
      room: current.room,
      clientId: current.clientId,
      handle: current.handle,
      isTyping: false,
    });
    if (peersMap.size === 0) {
      roomPeers.delete(current.room);
    } else {
      broadcastToRoom(current.room, {
        type: 'presence:update',
        room: current.room,
        peers: getRoomPeerList(current.room),
      });
    }
  };

  wss.on('connection', (ws: WebSocket) => {
    let session: SocketSession | null = null;

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        const str = typeof rawBuf === 'string' ? rawBuf : rawBuf.toString('utf-8');
        if (str.length > 16384) return;
        const parsed = JSON.parse(str);
        if (!parsed || typeof parsed !== 'object') return;
        msg = parsed as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg.type;
      if (type === 'ping') {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'pong' }));
        }
        return;
      }

      if (type === 'room:join') {
        const nextRoom = sanitizeRoomId(msg.room);
        const clientId = sanitizeId(msg.clientId, 'op');
        const handle = sanitizeHandle(msg.handle);

        if (session && session.room !== nextRoom) {
          leaveCurrentRoom(ws, session);
        }

        if (!roomMessages.has(nextRoom)) {
          if (roomMessages.size >= MAX_ROOMS) {
            const oldestKey = roomMessages.keys().next().value;
            if (oldestKey && !roomPeers.has(oldestKey)) {
              roomMessages.delete(oldestKey);
            }
          }
          roomMessages.set(nextRoom, []);
        }

        let peersMap = roomPeers.get(nextRoom);
        if (!peersMap) {
          peersMap = new Map();
          roomPeers.set(nextRoom, peersMap);
        }

        session = {
          room: nextRoom,
          clientId,
          handle,
          joinedAt: Date.now(),
        };
        peersMap.set(ws, session);

        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'room:init',
              room: nextRoom,
              messages: roomMessages.get(nextRoom) || [],
              peers: getRoomPeerList(nextRoom),
            })
          );
        }

        broadcastToRoom(
          nextRoom,
          {
            type: 'presence:update',
            room: nextRoom,
            peers: getRoomPeerList(nextRoom),
          },
          ws
        );
        return;
      }

      if (!session) return;

      if (type === 'handle:update') {
        session.handle = sanitizeHandle(msg.handle);
        broadcastToRoom(session.room, {
          type: 'presence:update',
          room: session.room,
          peers: getRoomPeerList(session.room),
        });
        return;
      }

      if (type === 'typing:set') {
        broadcastToRoom(
          session.room,
          {
            type: 'typing:update',
            room: session.room,
            clientId: session.clientId,
            handle: session.handle,
            isTyping: Boolean(msg.isTyping),
          },
          ws
        );
        return;
      }

      if (type === 'chat:send') {
        const rawText = typeof msg.text === 'string' ? msg.text.trim() : '';
        if (!rawText) return;
        const text = rawText.slice(0, 2000);
        const id = sanitizeId(msg.id, 'msg');

        let history = roomMessages.get(session.room);
        if (!history) {
          history = [];
          roomMessages.set(session.room, history);
        }

        const existing = history.find((item) => item.id === id);
        if (existing) {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'chat:message',
                room: session.room,
                message: existing,
              })
            );
          }
          return;
        }

        const outbound: ServerPeerMessage = {
          id,
          room: session.room,
          senderId: session.clientId,
          senderHandle: session.handle,
          text,
          createdAt: Date.now(),
        };

        history.push(outbound);
        if (history.length > MAX_MESSAGES_PER_ROOM) {
          history.splice(0, history.length - MAX_MESSAGES_PER_ROOM);
        }

        broadcastToRoom(session.room, {
          type: 'chat:message',
          room: session.room,
          message: outbound,
        });
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws, session);
      session = null;
    });

    ws.on('error', () => {
      leaveCurrentRoom(ws, session);
      session = null;
    });
  });

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (url.pathname === '/ws/comms') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

startServer();
