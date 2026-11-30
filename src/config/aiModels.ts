import { ACTIVE_ENV } from './active-env';

/**
 * Gemini models the app asks for, best first. Put reliable, low-latency models ahead of `-latest`
 * aliases (which can hit 503 high-demand spikes or reject thinkingBudget: 0), while keeping the
 * aliases as fallbacks in case any fixed version is retired (404).
 * An explicit EXPO_PUBLIC_GEMINI_MODEL is tried first when set.
 */
const configured = (ACTIVE_ENV.GEMINI_MODEL || '').trim();

const uniq = (list: string[]) => Array.from(new Set(list.filter(Boolean)));

/** Strong model first (photos, coaching). */
export const GEMINI_SMART_MODELS = uniq([configured, 'gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-flash-lite-latest']);

/** Fast model first (reading typed food, quick parsing). */
export const GEMINI_FAST_MODELS = uniq(['gemini-2.5-flash-lite', 'gemini-2.5-flash', configured, 'gemini-flash-lite-latest', 'gemini-flash-latest']);

/** Fixed versions are tried only after the aliases; a 404 from them means "retired", so move on. */
export const isRetiredStatus = (status: number) => status === 404;
