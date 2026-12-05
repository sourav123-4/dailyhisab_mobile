import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { TouchableOpacity } from './Touchable';
import { useAppTheme } from '../theme/appTheme';

/**
 * "Add with AI" on the Udhar, Loans, Investments and Salary pages: one typed line becomes a record,
 * and its money goes into Daily Hisab like any other entry.
 */
export function AiQuickLine({
  placeholder,
  examples,
  onSubmit,
}: {
  placeholder: string;
  examples: string[];
  /** Resolves to an error to show, or null when the line was saved. */
  onSubmit: (text: string) => Promise<string | null>;
}) {
  const theme = useAppTheme();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const err = await onSubmit(text);
      if (err) setError(err);
      else setText('');
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft || theme.border }]}>
      <Text style={[styles.title, { color: theme.primary }]}>✨ Add with AI</Text>
      <Text style={[styles.sub, { color: theme.subtle }]}>Type it in one line, in English, Hindi or Bengali</Text>
      <View style={[styles.inputRow, { backgroundColor: theme.surfaceAlt, borderColor: error ? theme.danger : theme.border }]}>
        <TextInput
          value={text}
          onChangeText={v => {
            setText(v);
            if (error) setError('');
          }}
          placeholder={placeholder}
          placeholderTextColor={theme.subtle}
          style={[styles.input, { color: theme.text }]}
          returnKeyType="done"
          onSubmitEditing={submit}
          editable={!busy}
          accessibilityLabel="Add with AI"
        />
        <TouchableOpacity
          onPress={submit}
          disabled={busy || !text.trim()}
          style={[styles.addBtn, { backgroundColor: theme.primary, opacity: busy || !text.trim() ? 0.6 : 1 }]}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Add"
        >
          {busy ? <ActivityIndicator size="small" color="#ffffff" /> : <Text style={styles.addText}>Add</Text>}
        </TouchableOpacity>
      </View>
      {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
        {examples.map(ex => (
          <TouchableOpacity
            key={ex}
            onPress={() => {
              setText(ex);
              setError('');
            }}
            style={[styles.chip, { backgroundColor: theme.primarySoft }]}
            activeOpacity={0.75}
          >
            <Text style={[styles.chipText, { color: theme.primary }]}>{ex}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
  },
  sub: {
    fontSize: 12,
    marginTop: -4,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 5,
    paddingVertical: 5,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 6,
    minWidth: 0,
  },
  addBtn: {
    minWidth: 60,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  addText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  error: {
    fontSize: 12,
    lineHeight: 17,
  },
  chips: {
    gap: 6,
    paddingRight: 4,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
