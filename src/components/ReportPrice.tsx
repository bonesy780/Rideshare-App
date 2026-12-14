import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { FareReport, parsePrice, submitReport, SubmitResult } from '../reports/report';
import { colors } from '../theme';

type Props = {
  appName: string;
  /** Builds the report once the rider has typed a price. */
  makeReport: (quotedPrice: number) => FareReport;
  onClose: () => void;
};

// Shown under a fare after the rider taps it, so they can tell us what the
// app actually charged when they come back.
export function ReportPrice({ appName, makeReport, onClose }: Props) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function send() {
    const price = parsePrice(text);
    if (price === null) {
      setMessage('Enter the price as shown, e.g. 19.93');
      return;
    }
    setSending(true);
    setMessage(null);
    try {
      setResult(await submitReport(makeReport(price)));
    } catch {
      setMessage("Couldn't send that. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  if (result) {
    return (
      <View style={styles.box}>
        <Text style={styles.thanks}>
          {result === 'sent'
            ? 'Thanks! Your price helps make these estimates more accurate.'
            : "Thanks! Saving prices isn't switched on yet, so this one wasn't stored."}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <Text style={styles.question}>What price did {appName} show?</Text>
      <View style={styles.row}>
        <Text style={styles.dollar}>$</Text>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="0.00"
          placeholderTextColor={colors.faint}
          keyboardType="decimal-pad"
          returnKeyType="send"
          onSubmitEditing={send}
        />
        <Pressable style={styles.sendButton} onPress={send} disabled={sending}>
          {sending ? (
            <ActivityIndicator color={colors.ink} />
          ) : (
            <Text style={styles.sendText}>Send</Text>
          )}
        </Pressable>
        <Pressable onPress={onClose} hitSlop={8}>
          <Text style={styles.skip}>Skip</Text>
        </Pressable>
      </View>
      {message && <Text style={styles.message}>{message}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: -6,
    marginBottom: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(56, 225, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 225, 255, 0.4)',
  },
  question: { fontSize: 14, fontWeight: '800', marginBottom: 8, color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dollar: { fontSize: 16, fontWeight: '800', color: colors.text },
  input: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.field,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 16,
    color: colors.text,
  },
  sendButton: {
    backgroundColor: colors.cyan,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
    minWidth: 64,
    alignItems: 'center',
  },
  sendText: { color: colors.ink, fontWeight: '800' },
  skip: { color: colors.muted, fontWeight: '700' },
  message: { color: colors.danger, marginTop: 6 },
  thanks: { fontSize: 14, color: colors.cheapest, fontWeight: '700' },
});
