import { ACTIVE_ENV } from './active-env';

/**
 * Gemini models the app asks for, best first. Google retires model versions (gemini-2.5-flash
 * was shut down on 1 Dec 2026 and its calls re-routed to a lite model), so current stable versions
 * come first and a `-latest` alias is kept last as a fallback that Google keeps pointed at a live
 * model. An explicit EXPO_PUBLIC_GEMINI_MODEL is tried first when set, unless it is retired.
 */
const RETIRED = new Set(['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-1.5-flash']);

const configuredRaw = (ACTIVE_ENV.GEMINI_MODEL || '').trim();
const configured = RETIRED.has(configuredRaw) ? '' : configuredRaw;

const uniq = (list: string[]) => Array.from(new Set(list.filter(Boolean)));

/** Strong model first (photos, coaching). */
export const GEMINI_SMART_MODELS = uniq([configured, 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash-lite']);

/** Fast model first (reading typed food, quick parsing). */
export const GEMINI_FAST_MODELS = uniq(['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-3.6-flash', 'gemini-flash-lite-latest']);

/** Fixed versions are tried only after the aliases; a 404 from them means "retired", so move on. */
export const isRetiredStatus = (status: number) => status === 404;

/**
 * The thinking setting a model understands: 2.5 models take a token budget (0 = off), Gemini 3.x
 * Flash and Flash-Lite take a level ("minimal" is near-off and fastest). Unknown models and the
 * `-latest` aliases get none, so the request is never rejected for it.
 */
export function thinkingConfigFor(model: string, level: 'off' | 'low'): Record<string, unknown> | undefined {
  if (model.startsWith('gemini-2.5-')) return { thinkingBudget: level === 'off' ? 0 : 512 };
  if (/^gemini-3\.[56]-flash(?:-lite)?$/.test(model)) return { thinkingLevel: level === 'off' ? 'minimal' : 'low' };
  return undefined;
}
