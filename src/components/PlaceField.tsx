import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { searchPlaces } from '../places/geocode';
import { Place } from '../places/types';
import { colors } from '../theme';

type Props = {
  label: string;
  placeholder: string;
  place: Place | null;
  onChange: (place: Place | null) => void;
  /** Rank results near this place first, e.g. the pickup when choosing a drop-off. */
  near?: Place | null;
};

export function PlaceField({ label, placeholder, place, onChange, near }: Props) {
  const [text, setText] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function search() {
    if (!text.trim()) return;
    setSearching(true);
    setMessage(null);
    try {
      const found = await searchPlaces(text, near);
      setResults(found);
      if (found.length === 0) setMessage('No matches. Try a street address with the city.');
    } catch {
      setMessage("Couldn't search right now. Check your connection and try again.");
    } finally {
      setSearching(false);
    }
  }

  if (place) {
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.chosen}>
          <View style={styles.chosenText}>
            <Text style={styles.placeName}>{place.name}</Text>
            <Text style={styles.placeAddress} numberOfLines={1}>
              {place.address}
            </Text>
          </View>
          <Pressable onPress={() => onChange(null)} hitSlop={8}>
            <Text style={styles.link}>Change</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={colors.faint}
          returnKeyType="search"
          onSubmitEditing={search}
          autoCorrect={false}
        />
        <Pressable style={styles.searchButton} onPress={search} disabled={searching}>
          {searching ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.searchButtonText}>Search</Text>
          )}
        </Pressable>
      </View>
      {message && <Text style={styles.message}>{message}</Text>}
      {results.map((result) => (
        <Pressable
          key={`${result.latitude},${result.longitude}`}
          style={styles.result}
          onPress={() => {
            onChange(result);
            setResults([]);
            setText('');
          }}
        >
          <Text style={styles.placeName}>{result.name}</Text>
          <Text style={styles.placeAddress} numberOfLines={1}>
            {result.address}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 14 },
  label: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.taxi,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  row: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    // Lets the box shrink on narrow screens instead of pushing the button out.
    minWidth: 0,
    backgroundColor: colors.field,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    color: colors.text,
  },
  searchButton: {
    backgroundColor: colors.lyft,
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: 'center',
    minWidth: 84,
    alignItems: 'center',
  },
  searchButtonText: { color: '#fff', fontWeight: '800' },
  message: { color: colors.danger, marginTop: 6 },
  result: {
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.fieldBorder,
  },
  chosen: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.field,
    borderWidth: 1.5,
    borderColor: colors.cyan,
    borderRadius: 12,
    padding: 12,
  },
  chosenText: { flex: 1, marginRight: 12 },
  placeName: { fontSize: 16, fontWeight: '700', color: colors.text },
  placeAddress: { fontSize: 13, color: colors.muted, marginTop: 2 },
  link: { color: colors.cyan, fontWeight: '800' },
});
