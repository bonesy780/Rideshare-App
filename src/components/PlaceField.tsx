import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { searchPlaces, suggestPlaces } from '../places/geocode';
import { LocationError, myLocation } from '../places/myLocation';
import { Place } from '../places/types';
import { colors } from '../theme';

type Props = {
  label: string;
  placeholder: string;
  place: Place | null;
  onChange: (place: Place | null) => void;
  /** Rank results near this place first, e.g. the pickup when choosing a drop-off. */
  near?: Place | null;
  /** Offer a "Use my location" button (for the pickup). */
  offerMyLocation?: boolean;
};

export function PlaceField({ label, placeholder, place, onChange, near, offerMyLocation }: Props) {
  const [text, setText] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  // Set when the list shows full search results rather than type-ahead suggestions.
  const searchedFor = useRef<string | null>(null);

  // Suggest places as the rider types, after a short pause.
  useEffect(() => {
    const query = text.trim();
    if (query.length < 3 || searchedFor.current === query) {
      if (query.length < 3) setResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      suggestPlaces(query, near, controller.signal)
        .then((found) => {
          setResults(found);
          setMessage(null);
        })
        .catch(() => {});
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, near]);

  async function useMyLocation() {
    setLocating(true);
    setMessage(null);
    try {
      onChange(await myLocation());
      setResults([]);
    } catch (error) {
      setMessage(
        error instanceof LocationError
          ? error.message
          : "Couldn't find your location. Try again, or type an address.",
      );
    } finally {
      setLocating(false);
    }
  }

  async function search() {
    if (!text.trim()) return;
    setSearching(true);
    setMessage(null);
    try {
      const found = await searchPlaces(text, near);
      searchedFor.current = text.trim();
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
          // Keep past searches out of the browser's and keyboard's suggestions.
          autoComplete="off"
          textContentType="none"
          importantForAutofill="no"
        />
        <Pressable style={styles.searchButton} onPress={search} disabled={searching}>
          {searching ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.searchButtonText}>Search</Text>
          )}
        </Pressable>
      </View>
      {results.length > 0 && (
        <View style={styles.dropdown}>
          {results.map((result, i) => (
            <Pressable
              key={`${result.latitude},${result.longitude}`}
              style={({ pressed }) => [
                styles.result,
                i === results.length - 1 && styles.resultLast,
                pressed && styles.resultPressed,
              ]}
              onPress={() => {
                onChange(result);
                setResults([]);
                setText('');
              }}
            >
              <Text style={styles.resultPin}>⌖</Text>
              <View style={styles.resultText}>
                <Text style={styles.placeName} numberOfLines={1}>
                  {result.name}
                </Text>
                <Text style={styles.placeAddress} numberOfLines={1}>
                  {result.address}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
      {offerMyLocation && (
        <Pressable
          style={styles.myLocation}
          onPress={useMyLocation}
          disabled={locating}
          accessibilityRole="button"
        >
          {locating ? (
            <ActivityIndicator color={colors.cyan} size="small" />
          ) : (
            <Text style={styles.myLocationDot}>◎</Text>
          )}
          <Text style={styles.myLocationText}>{locating ? 'Finding you…' : 'Use my location'}</Text>
        </Pressable>
      )}
      {message && <Text style={styles.message}>{message}</Text>}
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
  myLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.cyan,
    backgroundColor: 'rgba(56, 225, 255, 0.1)',
  },
  myLocationDot: { color: colors.cyan, fontSize: 16, fontWeight: '900' },
  myLocationText: { color: colors.cyan, fontSize: 14, fontWeight: '800' },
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
  dropdown: {
    marginTop: 6,
    backgroundColor: colors.field,
    borderWidth: 1.5,
    borderColor: colors.cyan,
    borderRadius: 12,
    overflow: 'hidden',
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.fieldBorder,
  },
  resultLast: { borderBottomWidth: 0 },
  resultPressed: { backgroundColor: 'rgba(56, 225, 255, 0.12)' },
  resultPin: { color: colors.cyan, fontSize: 18, fontWeight: '900' },
  resultText: { flex: 1, minWidth: 0 },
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
