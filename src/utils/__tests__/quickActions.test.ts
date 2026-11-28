import { parseQuickAction } from '../quickActions';

it('maps shortcut links to actions', () => {
  expect(parseQuickAction('dailyhisab://add')).toBe('add-expense');
  expect(parseQuickAction('dailyhisab:///voice')).toBe('voice');
  expect(parseQuickAction('dailyhisab://pay?from=shortcut')).toBe('pay');
  expect(parseQuickAction('dailyhisab://unknown')).toBeNull();
  expect(parseQuickAction('https://evil.example/add')).toBeNull();
  expect(parseQuickAction(null)).toBeNull();
});
