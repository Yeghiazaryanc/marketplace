import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
} from '../listings/listingTypes';
import { formatPriceCents } from '../../shared/utils/formatPriceCents';
import type {
  ConciergeChatMessage,
  ConciergeFiltersApplied,
  ConciergeHistoryMessage,
} from './aiTypes';

export const CONCIERGE_QUERY_MAX_LENGTH = 500;
export const CONCIERGE_HISTORY_MAX_MESSAGES = 6;
export const AI_DRAFT_NOTES_MAX_LENGTH = 500;

export interface ParsedSseFrame {
  event: string;
  data: string;
}

export interface SseStreamParser {
  push(chunk: string): ParsedSseFrame[];
  flush(): ParsedSseFrame[];
}

function parseRawSseBlock(block: string): ParsedSseFrame | null {
  const trimmed = block.trim();
  if (!trimmed) return null;

  let event = 'message';
  const dataLines: string[] = [];

  for (const rawLine of trimmed.split('\n')) {
    const line = rawLine.trimEnd();
    if (!line || line.startsWith(':')) continue;

    if (line.startsWith('event:')) {
      event = line.slice(6).trim() || 'message';
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  if (dataLines.length === 0) return null;

  return {
    event,
    data: dataLines.join('\n'),
  };
}

/**
 * Stateful buffered SSE frame parser resilient to TCP chunks splitting across
 * lines, JSON payloads, or `\n\n` / `\r\n\r\n` boundaries.
 */
export function createSseStreamParser(): SseStreamParser {
  let buffer = '';

  const extractCompleteFrames = (): ParsedSseFrame[] => {
    const frames: ParsedSseFrame[] = [];
    // Normalize CRLF so boundary matching is consistent across proxies
    buffer = buffer.replace(/\r\n/g, '\n');

    let separatorIndex = buffer.indexOf('\n\n');
    while (separatorIndex !== -1) {
      const block = buffer.slice(0, separatorIndex);
      buffer = buffer.slice(separatorIndex + 2);

      const frame = parseRawSseBlock(block);
      if (frame) {
        frames.push(frame);
      }

      separatorIndex = buffer.indexOf('\n\n');
    }

    return frames;
  };

  return {
    push(chunk: string): ParsedSseFrame[] {
      if (!chunk) return [];
      buffer += chunk;
      return extractCompleteFrames();
    },

    flush(): ParsedSseFrame[] {
      const remaining = buffer;
      buffer = '';
      const frame = parseRawSseBlock(remaining.replace(/\r\n/g, '\n'));
      return frame ? [frame] : [];
    },
  };
}

/**
 * Builds the `history` array for POST /api/v1/ai/concierge:
 * keeps at most the last 6 non-empty messages, each capped at 500 chars.
 */
export function buildConciergeHistoryPayload(
  messages: readonly ConciergeChatMessage[],
  maxMessages = CONCIERGE_HISTORY_MAX_MESSAGES
): ConciergeHistoryMessage[] {
  const valid = messages
    .filter((m) => !m.errorMessage && m.content.trim().length > 0)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, CONCIERGE_QUERY_MAX_LENGTH),
    }));

  if (valid.length <= maxMessages) {
    return valid;
  }

  return valid.slice(valid.length - maxMessages);
}

/**
 * Matches backend SSRF allowlist: only clean https://res.cloudinary.com/... URLs.
 */
export function isValidCloudinaryImageUrl(raw: string | undefined): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com') return false;
    if (parsed.username !== '' || parsed.password !== '') return false;
    if (parsed.port !== '') return false;
    return parsed.pathname.length > 1;
  } catch {
    return false;
  }
}

/**
 * Converts integer cents (e.g. 18500 or 4999) into a clean form price input string ("185" or "49.99").
 */
export function centsToDollarInputString(cents: number): string {
  if (!Number.isFinite(cents) || cents <= 0) return '';
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? String(dollars) : dollars.toFixed(2);
}

/**
 * Produces human-readable filter chips from `filtersApplied`.
 */
export function buildAppliedFilterChips(
  filters: ConciergeFiltersApplied | undefined
): string[] {
  if (!filters) return [];

  const chips: string[] = [];

  if (filters.category) {
    chips.push(CATEGORY_LABELS[filters.category] ?? filters.category);
  }
  if (filters.condition) {
    chips.push(CONDITION_LABELS[filters.condition] ?? filters.condition);
  }

  if (
    filters.minPriceCents !== undefined &&
    filters.maxPriceCents !== undefined
  ) {
    chips.push(
      `${formatPriceCents(filters.minPriceCents)} – ${formatPriceCents(filters.maxPriceCents)}`
    );
  } else if (filters.maxPriceCents !== undefined) {
    chips.push(`Max ${formatPriceCents(filters.maxPriceCents)}`);
  } else if (filters.minPriceCents !== undefined) {
    chips.push(`Min ${formatPriceCents(filters.minPriceCents)}`);
  }

  return chips;
}

export function shouldShowFallbackBadge(
  mode: 'semantic' | 'fallback' | undefined,
  degraded: boolean | undefined
): boolean {
  return mode === 'fallback' || Boolean(degraded);
}