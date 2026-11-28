/** Home-screen shortcuts and links: dailyhisab://add, dailyhisab://voice, dailyhisab://pay */
export type QuickAction = 'add-expense' | 'voice' | 'pay';

export function parseQuickAction(url: string | null | undefined): QuickAction | null {
  const m = /^dailyhisab:\/\/\/?([a-z-]+)/i.exec(url || '');
  if (!m) return null;
  switch (m[1].toLowerCase()) {
    case 'add':
    case 'add-expense':
      return 'add-expense';
    case 'voice':
      return 'voice';
    case 'pay':
    case 'scan':
      return 'pay';
    default:
      return null;
  }
}
