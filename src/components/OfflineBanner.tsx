import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from './Touchable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHisabSelector } from '../navigation/HisabAppContext';
import { useAppTheme } from '../theme/appTheme';

/**
 * A small pill above the tab bar while the phone is offline (it floats, so no screen layout moves): what still works (everything you enter is saved on
 * the phone) and what waits for internet. Tap to show or hide the details.
 */
export function OfflineBanner() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const online = useHisabSelector(app => app.networkOnline);
  const signedIn = useHisabSelector(app => Boolean(app.user && !app.user.isAnonymous && !app.localOnly));
  const [open, setOpen] = useState(false);
  if (online) return null;
  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: insets.bottom + 104, backgroundColor: theme.surface, borderColor: theme.warning }]}
    >
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setOpen(v => !v)}
        accessibilityRole="button"
        accessibilityLabel="You're offline. Tap for what works offline"
        accessibilityState={{ expanded: open }}
      >
        <Text style={[styles.title, { color: theme.text }]}>
          📴 You're offline · {signedIn ? 'saved on this phone, syncs when back online' : 'everything saves on this phone'}
          <Text style={{ color: theme.muted }}>  {open ? '▴' : '▾'}</Text>
        </Text>
        {open ? (
          <Text style={[styles.detail, { color: theme.muted }]}>
            Works offline: adding entries, budgets, logging meals by hand, workouts, weight and water.{'\n'}
            Needs internet: photo food scan, AI coach and smart entry, voice, most exercise videos (5 are built in), Google sign-in and cloud backup.
          </Text>
        ) : null}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  title: { fontSize: 12, fontWeight: '700' },
  detail: { fontSize: 11, lineHeight: 16, marginTop: 4 },
});
