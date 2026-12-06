import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { TouchableOpacity } from './Touchable';
import { KeyboardAvoidingView } from './KeyboardAvoidingView';
import { useAppTheme } from '../theme/appTheme';

/** Asks for an amount (Android has no built-in prompt). Mounted fresh each time it opens. */
export function AmountPromptModal({
  title,
  message,
  confirmLabel,
  quickAmounts = [100, 500, 1000, 2000],
  max,
  onConfirm,
  onClose,
}: {
  title: string;
  message?: string;
  confirmLabel: string;
  quickAmounts?: number[];
  /** Largest amount allowed (e.g. what is inside a box). */
  max?: number;
  onConfirm: (amount: number) => void;
  onClose: () => void;
}) {
  const theme = useAppTheme();
  const [text, setText] = useState('');
  const amount = Number(text.replace(/[^0-9.]/g, '')) || 0;
  const tooMuch = max !== undefined && amount > max;
  const ok = amount > 0 && !tooMuch;
  return (
    <Modal visible transparent statusBarTranslucent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          {message ? <Text style={[styles.message, { color: theme.muted }]}>{message}</Text> : null}
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Amount in ₹"
            placeholderTextColor={theme.subtle}
            keyboardType="decimal-pad"
            autoFocus
            style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: tooMuch ? theme.danger : theme.border }]}
            accessibilityLabel="Amount"
          />
          {tooMuch ? <Text style={[styles.message, { color: theme.danger }]}>Only ₹{max} is inside.</Text> : null}
          <View style={styles.quickRow}>
            {quickAmounts.filter(q => max === undefined || q <= max).map(q => (
              <TouchableOpacity key={q} onPress={() => setText(String(q))} style={[styles.quick, { backgroundColor: theme.primarySoft }]}>
                <Text style={[styles.quickText, { color: theme.primary }]}>₹{q}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.actions}>
            <TouchableOpacity onPress={onClose} style={[styles.btn, { backgroundColor: theme.surfaceAlt }]}>
              <Text style={[styles.btnText, { color: theme.text }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={!ok}
              onPress={() => {
                onConfirm(amount);
                onClose();
              }}
              style={[styles.btn, { backgroundColor: theme.primary, opacity: ok ? 1 : 0.5 }]}
              accessibilityLabel={confirmLabel}
            >
              <Text style={[styles.btnText, { color: '#ffffff' }]}>{confirmLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', padding: 24 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  card: { borderRadius: 20, borderWidth: 1, padding: 18, gap: 10 },
  title: { fontSize: 18, fontWeight: '800' },
  message: { fontSize: 13, lineHeight: 18 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 18, fontWeight: '700' },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  quick: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  quickText: { fontSize: 13, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btn: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  btnText: { fontSize: 15, fontWeight: '800' },
});
