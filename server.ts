import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-4-hydrogen';

interface MemoryItem {
  id: string;
  title: string;
  content: string;
  category: 'preference' | 'project' | 'idea' | 'conversation';
  tags: string[];
  pinned: boolean;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface CreatorProfileInput {
  displayName?: string;
  creatorFocus?: string;
}

function getGenAI(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check the Settings > Secrets panel.'
    );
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

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'API key was rejected. Please verify your Gemini API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit reached. Please pause a moment and try again.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unable to complete AI request.',
  };
}

function writeSse(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

async function selectRelevantMemories(
  ai: GoogleGenAI,
  message: string,
  history: ChatTurn[],
  memories: MemoryItem[]
): Promise<{ selected: MemoryItem[]; reasons: Record<string, string> }> {
  if (!memories.length) {
    return { selected: [], reasons: {} };
  }

  const pinned = memories.filter((m) => m.pinned).slice(0, 6);
  const unpinned = memories.filter((m) => !m.pinned).slice(0, 60);

  const reasons: Record<string, string> = {};
  for (const m of pinned) {
    reasons[m.id] = 'Pinned creator context';
  }

  if (!unpinned.length) {
    return { selected: pinned, reasons };
  }

  const recentContext = history
    .slice(-4)
    .map((h) => `${h.role}: ${h.content.slice(0, 220)}`)
    .join('\n');

  const catalog = unpinned
    .map(
      (m) =>
        `ID: ${m.id} | Category: ${m.category} | Title: ${m.title} | Tags: ${m.tags.join(', ')} | Summary: ${m.content.slice(0, 260)}`
    )
    .join('\n');

  try {
    const retrieval = await ai.models.generateContent({
      model: MODEL,
      contents: `Recent conversation:\n${recentContext || '(new conversation)'}\n\nLatest creator message:\n${message}\n\nSaved creator memories:\n${catalog}\n\nSelect up to 6 memory IDs that are genuinely relevant to answering or personalizing a reply to the creator's latest message. Do not select unrelated memories. Return an empty array if none apply.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            matches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  reason: {
                    type: Type.STRING,
                    description: 'Brief 4-8 word reason this memory is relevant.',
                  },
                },
                required: ['id', 'reason'],
              },
            },
          },
          required: ['matches'],
        },
      },
    });

    const parsed = JSON.parse((retrieval.text ?? '{"matches":[]}').trim()) as {
      matches?: Array<{ id: string; reason: string }>;
    };

    const byId = new Map(unpinned.map((m) => [m.id, m]));
    const matched: MemoryItem[] = [];
    for (const item of parsed.matches ?? []) {
      const found = byId.get(item.id);
      if (found && matched.length < 6) {
        matched.push(found);
        reasons[found.id] = item.reason || 'Relevant saved memory';
      }
    }

    return { selected: [...pinned, ...matched].slice(0, 12), reasons };
  } catch {
    // Graceful lexical fallback if structured selection momentarily hiccups
    const tokens = message
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length > 2);
    const scored = unpinned
      .map((m) => {
        const hay = `${m.title} ${m.content} ${m.tags.join(' ')} ${m.category}`.toLowerCase();
        const hits = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
        return { m, hits };
      })
      .filter((x) => x.hits > 0)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 5);

    for (const s of scored) {
      reasons[s.m.id] = 'Keyword match';
    }
    return {
      selected: [...pinned, ...scored.map((s) => s.m)].slice(0, 12),
      reasons,
    };
  }
}

async function extractMemorySuggestions(
  ai: GoogleGenAI,
  userMessage: string,
  assistantReply: string,
  existingMemories: MemoryItem[]
): Promise<
  Array<{
    title: string;
    content: string;
    category: 'preference' | 'project' | 'idea' | 'conversation';
    tags: string[];
  }>
> {
  if (userMessage.trim().length < 18) {
    return [];
  }

  const existingTitles = existingMemories
    .slice(0, 40)
    .map((m) => `- [${m.category}] ${m.title}`)
    .join('\n');

  try {
    const extraction = await ai.models.generateContent({
      model: MODEL,
      contents: `Analyze this exchange between a content creator and Nova. Extract 0 to 2 durable, specific memories worth remembering for future conversations (such as a creative preference, style rule, gear/workflow detail, active project milestone, or concrete content idea).

Rules:
- Only extract genuinely reusable, durable information stated or decided by the creator.
- Do NOT extract trivial greetings, generic advice, or duplicates of existing memories.
- Keep titles concise (3-9 words) and content crisp (1-3 clear sentences).
- Include 1-3 short lowercase tags per memory (no # symbol).

Existing memories (avoid duplicates):
${existingTitles || '(none yet)'}

Creator said:
${userMessage.slice(0, 2000)}

Nova replied:
${assistantReply.slice(0, 1500)}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  content: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: ['preference', 'project', 'idea', 'conversation'],
                  },
                  tags: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['title', 'content', 'category', 'tags'],
              },
            },
          },
          required: ['suggestions'],
        },
      },
    });

    const parsed = JSON.parse((extraction.text ?? '{"suggestions":[]}').trim()) as {
      suggestions?: Array<{
        title: string;
        content: string;
        category: 'preference' | 'project' | 'idea' | 'conversation';
        tags: string[];
      }>;
    };

    return (parsed.suggestions ?? [])
      .filter((s) => s.title?.trim() && s.content?.trim())
      .slice(0, 2)
      .map((s) => ({
        title: s.title.trim().slice(0, 140),
        content: s.content.trim().slice(0, 4000),
        category: (['preference', 'project', 'idea', 'conversation'].includes(s.category)
          ? s.category
          : 'idea') as 'preference' | 'project' | 'idea' | 'conversation',
        tags: (Array.isArray(s.tags) ? s.tags : [])
          .map((t) => String(t).replace(/^#/, '').trim().toLowerCase().slice(0, 40))
          .filter(Boolean)
          .slice(0, 5),
      }));
  } catch {
    return [];
  }
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Streaming Chat with Automatic Memory Retrieval & Extraction
  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = req.body as {
      message?: string;
      history?: ChatTurn[];
      memories?: MemoryItem[];
      creatorProfile?: CreatorProfileInput;
      autoRemember?: boolean;
    };

    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }

    const history = Array.isArray(body.history) ? body.history.slice(-14) : [];
    const memories = Array.isArray(body.memories) ? body.memories.slice(0, 80) : [];
    const profile = body.creatorProfile ?? {};
    const autoRemember = body.autoRemember !== false;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      const ai = getGenAI();

      // 1. Retrieve relevant memories
      const { selected, reasons } = await selectRelevantMemories(
        ai,
        message,
        history,
        memories
      );

      writeSse(res, 'recalled', {
        memoryIds: selected.map((m) => m.id),
        reasons,
      });

      // 2. Compose creator-aware system instruction
      const memoryContextBlock = selected.length
        ? selected
            .map(
              (m) =>
                `- [${m.category.toUpperCase()}${m.pinned ? ' · PINNED' : ''}] ${m.title}: ${m.content}${m.tags.length ? ` (tags: ${m.tags.join(', ')})` : ''}`
            )
            .join('\n')
        : 'No saved memories matched yet.';

      const systemInstruction = `You are Nova, a minimalist, deeply attentive AI creative partner built exclusively for content creators.

Creator Profile:
- Name: ${profile.displayName || 'Creator'}
- Creative Focus: ${profile.creatorFocus || 'Content creation'}

Recalled Creator Memories (use these naturally and faithfully to personalize your guidance, scripts, hooks, outlines, and creative feedback):
${memoryContextBlock}

Communication Style:
- Calm, editorial, incisive, and practical—like a seasoned creative director who knows the creator's studio, voice, projects, and standards by heart.
- Seamlessly honor saved preferences (tone, pacing, gear, audience, sponsor rules, formatting) without robotic disclaimers like "Based on my memory database."
- When referencing a saved project, preference, or past idea, weave it naturally into your thinking.
- Use clean Markdown with clear structure (concise paragraphs, tight bullet points, or crisp outlines when drafting scripts or briefs). Avoid filler praise and exclamation marks.`;

      const contents = [
        ...history.map((turn) => ({
          role: turn.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: turn.content }],
        })),
        {
          role: 'user',
          parts: [{ text: message }],
        },
      ];

      // 3. Stream assistant reply
      const stream = await ai.models.generateContentStream({
        model: MODEL,
        contents,
        config: {
          systemInstruction,
        },
      });

      let fullReply = '';
      for await (const chunk of stream) {
        const text = chunk.text;
        if (text) {
          fullReply += text;
          writeSse(res, 'delta', { text });
        }
      }

      // 4. Optional structured memory extraction
      if (autoRemember && fullReply.trim()) {
        const suggestions = await extractMemorySuggestions(
          ai,
          message,
          fullReply,
          memories
        );
        if (suggestions.length > 0) {
          writeSse(res, 'suggestions', { suggestions });
        }
      }

      writeSse(res, 'done', { ok: true });
      res.end();
    } catch (err) {
      const formatted = formatApiError(err);
      writeSse(res, 'error', { message: formatted.message, status: formatted.status });
      res.end();
    }
  });

  // Semantic AI Memory Search
  app.post('/api/search', async (req: Request, res: Response) => {
    const body = req.body as {
      query?: string;
      memories?: MemoryItem[];
    };

    const query = typeof body.query === 'string' ? body.query.trim() : '';
    const memories = Array.isArray(body.memories) ? body.memories.slice(0, 100) : [];

    if (!query) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }

    if (!memories.length) {
      res.json({ results: [] });
      return;
    }

    try {
      const ai = getGenAI();
      const catalog = memories
        .map(
          (m) =>
            `ID: ${m.id} | Category: ${m.category} | Pinned: ${m.pinned} | Title: ${m.title} | Tags: ${m.tags.join(', ')} | Content: ${m.content.slice(0, 320)}`
        )
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `You are Nova's semantic memory search engine. A content creator is searching their saved memories with this natural-language query:
"${query}"

Saved memories:
${catalog}

Return the matching memory IDs ranked from most relevant to least relevant (up to 12 matches). Include conceptual matches even when exact words differ. Provide a concise 5-12 word explanation of why each memory matches the query.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              results: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: ['id', 'reason'],
                },
              },
            },
            required: ['results'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"results":[]}').trim()) as {
        results?: Array<{ id: string; reason: string }>;
      };

      const validIds = new Set(memories.map((m) => m.id));
      const results = (parsed.results ?? []).filter((r) => validIds.has(r.id));
      res.json({ results });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Distill a Conversation into a Saved Conversation Memory
  app.post('/api/summarize', async (req: Request, res: Response) => {
    const body = req.body as {
      conversationTitle?: string;
      messages?: ChatTurn[];
    };

    const messages = Array.isArray(body.messages) ? body.messages.slice(-24) : [];
    if (!messages.length) {
      res.status(400).json({ error: 'Messages are required to summarize.' });
      return;
    }

    try {
      const ai = getGenAI();
      const transcript = messages
        .map((m) => `${m.role === 'user' ? 'Creator' : 'Nova'}: ${m.content.slice(0, 800)}`)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Distill this creative conversation into a single concise, high-value memory note so Nova can recall key decisions, angles, hooks, or preferences in future sessions.

Conversation title: ${body.conversationTitle || 'Untitled session'}

Transcript:
${transcript}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Concise 4-10 word summary title.',
              },
              content: {
                type: Type.STRING,
                description: 'Clear 2-4 sentence summary capturing decisions, preferences, and next steps.',
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-4 short lowercase tags without #.',
              },
            },
            required: ['title', 'content', 'tags'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        title?: string;
        content?: string;
        tags?: string[];
      };

      res.json({
        title: (parsed.title || body.conversationTitle || 'Conversation summary').slice(0, 140),
        content: (parsed.content || '').slice(0, 4000),
        tags: (Array.isArray(parsed.tags) ? parsed.tags : [])
          .map((t) => String(t).replace(/^#/, '').trim().toLowerCase().slice(0, 40))
          .filter(Boolean)
          .slice(0, 6),
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nova server running at http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start Nova server:', err);
  process.exit(1);
});
