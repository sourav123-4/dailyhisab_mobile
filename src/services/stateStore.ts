import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Stores app state as one entry per big collection plus one "core" entry for everything else,
 * and only rewrites the parts whose object identity changed since the last write. Adding one
 * expense rewrites the transactions entry only, instead of serialising the whole account
 * (every loan, card, goal...) on the JS thread after each edit.
 *
 * Reading falls back to the older single-entry format, so existing installs upgrade in place.
 */

const SEP = '::';
const CORE = 'core';

type Parts = Record<string, unknown>;
const lastWritten = new Map<string, Parts>();

const partKey = (baseKey: string, part: string) => `${baseKey}${SEP}${part}`;

function splitParts<T extends object>(state: T, arrayKeys: readonly (keyof T & string)[]) {
  const core: Record<string, unknown> = {};
  const parts: Parts = {};
  for (const key of Object.keys(state) as (keyof T & string)[]) {
    if (arrayKeys.includes(key)) parts[key] = state[key];
    else core[key] = state[key];
  }
  return { core, parts };
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Writes only the changed parts. Writes are queued so they land in order. Resolves to how many
 * entries were written (0 = nothing changed).
 */
export function writeState<T extends object>(baseKey: string, state: T, arrayKeys: readonly (keyof T & string)[]): Promise<number> {
  const job = queue.then(() => writeNow(baseKey, state, arrayKeys));
  queue = job.catch(() => undefined);
  return job;
}

async function writeNow<T extends object>(baseKey: string, state: T, arrayKeys: readonly (keyof T & string)[]) {
  const { core, parts } = splitParts(state, arrayKeys);
  const previous = lastWritten.get(baseKey);
  const writes: [string, string][] = [];
  const next: Parts = {};

  for (const key of arrayKeys) {
    next[key] = parts[key];
    if (!previous || previous[key] !== parts[key]) writes.push([partKey(baseKey, key), JSON.stringify(parts[key] ?? [])]);
  }
  const coreJson = JSON.stringify(core);
  next[CORE] = coreJson;
  if (!previous || previous[CORE] !== coreJson) writes.push([partKey(baseKey, CORE), coreJson]);

  if (!writes.length) return 0;
  await AsyncStorage.multiSet(writes);
  lastWritten.set(baseKey, next);
  if (!previous) {
    // First split write for this key: the old single-entry copy is now stale.
    await AsyncStorage.removeItem(baseKey).catch(() => undefined);
  }
  return writes.length;
}

/** Reads state written by writeState, or the legacy single JSON entry. null if nothing is stored. */
export async function readState(baseKey: string, arrayKeys: readonly string[]): Promise<Record<string, unknown> | null> {
  const keys = [partKey(baseKey, CORE), ...arrayKeys.map(k => partKey(baseKey, k))];
  const entries = await AsyncStorage.multiGet(keys);
  const [, coreRaw] = entries[0];
  if (coreRaw != null) {
    const state: Record<string, unknown> = JSON.parse(coreRaw);
    entries.slice(1).forEach(([, raw], index) => {
      if (raw != null) state[arrayKeys[index]] = JSON.parse(raw);
    });
    return state;
  }
  const legacy = await AsyncStorage.getItem(baseKey);
  return legacy ? JSON.parse(legacy) : null;
}

/** Forgets what was last written (after an account switch), so the next write is complete. */
export function resetStateWriteCache(baseKey?: string) {
  if (baseKey) lastWritten.delete(baseKey);
  else lastWritten.clear();
}
