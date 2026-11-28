import type {
  Memory,
  MemoryCategory,
  SemanticSearchMatch,
  SuggestedMemory,
} from '../types';
import { generateSafeId } from './validation';

export interface StreamChatParams {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  memories: Memory[];
  creatorProfile: { displayName: string; creatorFocus: string };
  autoRemember: boolean;
  signal?: AbortSignal;
  onRecalled: (memoryIds: string[], reasons: Record<string, string>) => void;
  onDelta: (textChunk: string) => void;
  onSuggestions: (suggestions: SuggestedMemory[]) => void;
}

export async function streamNovaChat(params: StreamChatParams): Promise<string> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify({
      message: params.message,
      history: params.history,
      memories: params.memories.map((m) => ({
        id: m.id,
        title: m.title,
        content: m.content,
        category: m.category,
        tags: m.tags,
        pinned: m.pinned,
      })),
      creatorProfile: params.creatorProfile,
      autoRemember: params.autoRemember,
    }),
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) errorMessage = data.error;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(errorMessage);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Unable to read streaming response.');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  const processEventBlock = (block: string) => {
    const lines = block.split('\n');
    let eventName = 'message';
    let dataStr = '';

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataStr += line.slice(5).trim();
      }
    }

    if (!dataStr) return;

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(dataStr) as Record<string, unknown>;
    } catch {
      return;
    }

    if (eventName === 'recalled') {
      const ids = Array.isArray(payload.memoryIds)
        ? payload.memoryIds.map(String)
        : [];
      const reasons =
        payload.reasons && typeof payload.reasons === 'object'
          ? (payload.reasons as Record<string, string>)
          : {};
      params.onRecalled(ids, reasons);
    } else if (eventName === 'delta') {
      const text = typeof payload.text === 'string' ? payload.text : '';
      if (text) {
        fullText += text;
        params.onDelta(text);
      }
    } else if (eventName === 'suggestions') {
      const raw = Array.isArray(payload.suggestions) ? payload.suggestions : [];
      const formatted: SuggestedMemory[] = raw.map((item) => {
        const obj = item as Record<string, unknown>;
        return {
          id: generateSafeId('sug'),
          title: String(obj.title ?? ''),
          content: String(obj.content ?? ''),
          category: (['preference', 'project', 'idea', 'conversation'].includes(
            String(obj.category)
          )
            ? String(obj.category)
            : 'idea') as MemoryCategory,
          tags: Array.isArray(obj.tags) ? obj.tags.map(String) : [],
          saved: false,
        };
      });
      if (formatted.length > 0) {
        params.onSuggestions(formatted);
      }
    } else if (eventName === 'error') {
      throw new Error(
        typeof payload.message === 'string'
          ? payload.message
          : 'Nova encountered an error generating a reply.'
      );
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex = buffer.indexOf('\n\n');
    while (sepIndex !== -1) {
      const block = buffer.slice(0, sepIndex).trim();
      buffer = buffer.slice(sepIndex + 2);
      if (block) {
        processEventBlock(block);
      }
      sepIndex = buffer.indexOf('\n\n');
    }
  }

  if (buffer.trim()) {
    processEventBlock(buffer.trim());
  }

  return fullText;
}

export async function semanticSearchMemories(
  query: string,
  memories: Memory[]
): Promise<SemanticSearchMatch[]> {
  const response = await fetch('/api/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query,
      memories: memories.map((m) => ({
        id: m.id,
        title: m.title,
        content: m.content,
        category: m.category,
        tags: m.tags,
        pinned: m.pinned,
      })),
    }),
  });

  const data = (await response.json()) as {
    results?: SemanticSearchMatch[];
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || 'Semantic search failed.');
  }

  return Array.isArray(data.results) ? data.results : [];
}

export async function summarizeConversation(
  conversationTitle: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
): Promise<{ title: string; content: string; tags: string[] }> {
  const response = await fetch('/api/summarize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      conversationTitle,
      messages,
    }),
  });

  const data = (await response.json()) as {
    title?: string;
    content?: string;
    tags?: string[];
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || 'Unable to summarize conversation.');
  }

  return {
    title: data.title || conversationTitle,
    content: data.content || '',
    tags: Array.isArray(data.tags) ? data.tags : [],
  };
}
