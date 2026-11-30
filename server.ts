import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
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
  const handleClose = () => abortController.abort();
  req.on('close', handleClose);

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
    req.off('close', handleClose);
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
  const handleClose = () => abortController.abort();
  req.on('close', handleClose);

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
    req.off('close', handleClose);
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
      clientClosed = true;
    };
    req.on('close', onClose);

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
      req.off('close', onClose);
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

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

startServer();
