import type { MemoryCategory, ThemeMode } from '../types';

/**
 * Verbatim volumetric boundaries synchronized with firebase-blueprint.json and firestore.rules.
 */
export const SCHEMA_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DISPLAY_NAME_MAX: 80,
  CREATOR_FOCUS_MAX: 160,
  MEMORY_TITLE_MAX: 140,
  MEMORY_CONTENT_MAX: 4000,
  MEMORY_TAGS_MAX_COUNT: 8,
  MEMORY_TAG_MAX_LEN: 40,
  CONVERSATION_TITLE_MAX: 140,
  CONVERSATION_PREVIEW_MAX: 300,
  MESSAGE_CONTENT_MAX: 16000,
  RECALLED_IDS_MAX_COUNT: 12,
} as const;

export const VALID_MEMORY_CATEGORIES: readonly MemoryCategory[] = [
  'preference',
  'project',
  'idea',
  'conversation',
] as const;

export function generateSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  const raw = `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
  return raw.slice(0, SCHEMA_LIMITS.ID_MAX);
}

export function sanitizeDisplayName(value: string): string {
  const cleaned = value.trim().slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
  return cleaned.length > 0 ? cleaned : 'Creator';
}

export function sanitizeCreatorFocus(value: string): string {
  return value.trim().slice(0, SCHEMA_LIMITS.CREATOR_FOCUS_MAX);
}

export function sanitizeTheme(value: unknown): ThemeMode {
  return value === 'dark' ? 'dark' : 'light';
}

export function sanitizeMemoryCategory(value: unknown): MemoryCategory {
  if (
    typeof value === 'string' &&
    (VALID_MEMORY_CATEGORIES as readonly string[]).includes(value)
  ) {
    return value as MemoryCategory;
  }
  return 'idea';
}

export function sanitizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of tags) {
    const cleaned = tag
      .replace(/^#/, '')
      .trim()
      .toLowerCase()
      .slice(0, SCHEMA_LIMITS.MEMORY_TAG_MAX_LEN);
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
      if (out.length >= SCHEMA_LIMITS.MEMORY_TAGS_MAX_COUNT) break;
    }
  }
  return out;
}

export function parseTagsInput(raw: string): string[] {
  return sanitizeTags(raw.split(/[,\n]+/));
}

export function sanitizeMemoryPayload(input: {
  title: string;
  content: string;
  category: MemoryCategory;
  tags: string[];
  pinned: boolean;
  sourceConversationId?: string;
}) {
  const title = input.title.trim().slice(0, SCHEMA_LIMITS.MEMORY_TITLE_MAX);
  const content = input.content.trim().slice(0, SCHEMA_LIMITS.MEMORY_CONTENT_MAX);
  const sourceConversationId = (input.sourceConversationId ?? '')
    .trim()
    .slice(0, SCHEMA_LIMITS.ID_MAX);

  return {
    title: title || 'Untitled memory',
    content: content || title || 'Saved note',
    category: sanitizeMemoryCategory(input.category),
    tags: sanitizeTags(input.tags),
    pinned: Boolean(input.pinned),
    sourceConversationId:
      sourceConversationId && SCHEMA_LIMITS.ID_PATTERN.test(sourceConversationId)
        ? sourceConversationId
        : '',
  };
}

export function sanitizeConversationTitle(value: string): string {
  const cleaned = value.trim().replace(/\s+/g, ' ').slice(0, SCHEMA_LIMITS.CONVERSATION_TITLE_MAX);
  return cleaned || 'New conversation';
}

export function sanitizeConversationPreview(value: string): string {
  return value
    .replace(/[#*_`>\[\]]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SCHEMA_LIMITS.CONVERSATION_PREVIEW_MAX);
}

export function sanitizeMessageContent(value: string): string {
  return value.trim().slice(0, SCHEMA_LIMITS.MESSAGE_CONTENT_MAX);
}

export function sanitizeRecalledIds(ids: string[]): string[] {
  const unique = new Set<string>();
  const result: string[] = [];
  for (const id of ids) {
    const trimmed = id.trim().slice(0, SCHEMA_LIMITS.ID_MAX);
    if (trimmed && SCHEMA_LIMITS.ID_PATTERN.test(trimmed) && !unique.has(trimmed)) {
      unique.add(trimmed);
      result.push(trimmed);
      if (result.length >= SCHEMA_LIMITS.RECALLED_IDS_MAX_COUNT) break;
    }
  }
  return result;
}

export function formatRelativeTime(dateLike: Date | { toDate?: () => Date } | null | undefined): string {
  if (!dateLike) return 'Just now';
  const date = typeof (dateLike as { toDate?: () => Date }).toDate === 'function'
    ? (dateLike as { toDate: () => Date }).toDate()
    : dateLike instanceof Date
      ? dateLike
      : null;
  if (!date) return 'Just now';

  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const CATEGORY_LABELS: Record<MemoryCategory, string> = {
  preference: 'Preference',
  project: 'Project',
  idea: 'Idea',
  conversation: 'Conversation',
};

export const STARTER_CREATOR_MEMORIES: Array<{
  title: string;
  content: string;
  category: MemoryCategory;
  tags: string[];
  pinned: boolean;
}> = [
  {
    title: 'Editorial voice & pacing guidelines',
    content:
      'Keep scripts calm, understated, and documentary-style. Open with a single concrete observation instead of hype intros. Avoid cliches like "smash subscribe" and keep average sentences crisp for natural voiceover delivery.',
    category: 'preference',
    tags: ['voice', 'scripting', 'tone'],
    pinned: true,
  },
  {
    title: 'Primary studio lighting & camera setup',
    content:
      'A-cam: Sony FX3 with 35mm f/1.4 GM at 24fps, S-Log3. Key light is an Aputure 600d diffused through a 4x4 silk at 5600K, camera-left at 45 degrees with negative fill on the shadow side.',
    category: 'preference',
    tags: ['gear', 'lighting', 'studio'],
    pinned: true,
  },
  {
    title: 'Autumn mini-doc: The Architecture of Focus',
    content:
      '14-minute YouTube visual essay exploring how physical workspaces shape deep creative output. Three chapters: Acoustic Stillness, Tactile Tools, and Digital Restraint. Target publish date: first Sunday of next month.',
    category: 'project',
    tags: ['youtube', 'documentary', 'q4'],
    pinned: false,
  },
  {
    title: 'Sponsorship integration rules',
    content:
      'Only accept mid-roll sponsors relevant to creative craft, software tools, or audio/camera gear. Maximum 60 seconds, written in my own conversational voice, placed naturally after Act 1.',
    category: 'preference',
    tags: ['sponsors', 'business'],
    pinned: false,
  },
  {
    title: 'Short-form series: 60-Second Frame Breakdowns',
    content:
      'Weekly Reels/Shorts series dissecting one shot from each main essay—showing raw S-Log3, lighting diagram, color grade node tree, and sound design stems in under a minute.',
    category: 'idea',
    tags: ['shorts', 'reels', 'behind-the-scenes'],
    pinned: false,
  },
];
