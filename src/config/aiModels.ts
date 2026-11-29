import { ACTIVE_ENV } from './active-env';

/**
 * Gemini models the app asks for, best first. Google retires fixed model versions (gemini-2.5-flash
 * started returning 404 "no longer available" in 2026), so the auto-updating `-latest` aliases come
 * first: they always point at the current Flash / Flash-Lite. The 2.5 names stay as a last resort.
 * A model set in EXPO_PUBLIC_GEMINI_MODEL is tried after the aliases.
 */
const configured = (ACTIVE_ENV.GEMINI_MODEL || '').trim();

const uniq = (list: string[]) => Array.from(new Set(list.filter(Boolean)));

/** Strong model first (photos, coaching). */
export const GEMINI_SMART_MODELS = uniq(['gemini-flash-latest', configured, 'gemini-flash-lite-latest', 'gemini-2.5-flash', 'gemini-2.5-flash-lite']);

/** Fast model first (reading typed food, quick parsing). */
export const GEMINI_FAST_MODELS = uniq(['gemini-flash-lite-latest', 'gemini-flash-latest', configured, 'gemini-2.5-flash-lite', 'gemini-2.5-flash']);

/** Fixed versions are tried only after the aliases; a 404 from them means "retired", so move on. */
export const isRetiredStatus = (status: number) => status === 404;
