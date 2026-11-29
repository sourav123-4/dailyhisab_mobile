import { Platform, ViewStyle } from 'react-native';
import type { AppTheme } from './appTheme';

/** Spacing scale (dp). Screens use these instead of one-off numbers. */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

/** Corner radii. Cards 16, controls 12, chips 999. */
export const radius = { sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, pill: 999 } as const;

/** Type scale: size, weight and line height for each text role. */
export const type = {
  display: { fontSize: 30, fontWeight: '800', letterSpacing: -0.6, lineHeight: 36 },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4, lineHeight: 28 },
  heading: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2, lineHeight: 22 },
  body: { fontSize: 15, fontWeight: '500', lineHeight: 21 },
  bodyStrong: { fontSize: 15, fontWeight: '700', lineHeight: 21 },
  caption: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  number: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
} as const;

/**
 * The standard card: surface colour, hairline border and, in light mode, a soft shadow.
 * Dark mode uses the border only (shadows don't read on dark surfaces).
 */
export function cardStyle(theme: AppTheme, elevated = false): ViewStyle {
  return {
    backgroundColor: theme.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: theme.borderSoft,
    ...(theme.dark
      ? {}
      : Platform.select<ViewStyle>({
          ios: { shadowColor: '#101828', shadowOpacity: elevated ? 0.1 : 0.05, shadowRadius: elevated ? 18 : 10, shadowOffset: { width: 0, height: elevated ? 8 : 3 } },
          default: { elevation: elevated ? 4 : 1 },
        }) ?? {}),
  };
}
