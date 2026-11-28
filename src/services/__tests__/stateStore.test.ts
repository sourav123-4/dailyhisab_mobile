import AsyncStorage from '@react-native-async-storage/async-storage';
import { readState, resetStateWriteCache, writeState } from '../stateStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const KEYS = ['transactions', 'loans'] as const;
type S = { currency: string; transactions: { id: string }[]; loans: { id: string }[] };

beforeEach(async () => {
  await AsyncStorage.clear();
  resetStateWriteCache();
  jest.clearAllMocks();
});

it('round-trips state split into parts', async () => {
  const state: S = { currency: '₹', transactions: [{ id: 't1' }], loans: [{ id: 'l1' }] };
  await writeState('base', state, KEYS);
  expect(await readState('base', KEYS)).toEqual(state);
});

it('rewrites only the collection that changed', async () => {
  const state: S = { currency: '₹', transactions: [{ id: 't1' }], loans: [{ id: 'l1' }] };
  expect(await writeState('base', state, KEYS)).toBe(3);
  const next = { ...state, transactions: [{ id: 't2' }, ...state.transactions] };
  expect(await writeState('base', next, KEYS)).toBe(1);
  expect(await writeState('base', next, KEYS)).toBe(0);
  expect(await writeState('base', { ...next, currency: '$' }, KEYS)).toBe(1);
  expect((await readState('base', KEYS))?.currency).toBe('$');
});

it('reads the legacy single-entry format and replaces it on first write', async () => {
  const legacy: S = { currency: '₹', transactions: [{ id: 'old' }], loans: [] };
  await AsyncStorage.setItem('base', JSON.stringify(legacy));
  expect(await readState('base', KEYS)).toEqual(legacy);
  await writeState('base', legacy, KEYS);
  expect(await AsyncStorage.getItem('base')).toBeNull();
  expect(await readState('base', KEYS)).toEqual(legacy);
});

it('returns null when nothing is stored', async () => {
  expect(await readState('missing', KEYS)).toBeNull();
});
