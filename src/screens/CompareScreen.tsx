import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { BookingLink, bookingLink } from '../booking/links';
import { PlaceField } from '../components/PlaceField';
import { ReportPrice } from '../components/ReportPrice';
import { DemandLevel, demandLevel, trafficFactor } from '../fares/demand';
import { estimateAll, FareEstimate, Trip } from '../fares/estimate';
import { getTrip, isAirport } from '../places/route';
import { Place } from '../places/types';
import { buildReport } from '../reports/report';

const money = (amount: number) => `$${amount.toFixed(2)}`;

export function CompareScreen() {
  const [from, setFrom] = useState<Place | null>(null);
  const [to, setTo] = useState<Place | null>(null);
  const [bigCar, setBigCar] = useState(false);
  const [trip, setTrip] = useState<Trip | null>(null);
  // How busy it is when the route was looked up, which sets traffic and surge ranges.
  const [demand, setDemand] = useState<DemandLevel>('normal');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The fare the rider last opened in Uber or Lyft, to ask what it really cost.
  const [reportingId, setReportingId] = useState<string | null>(null);

  // Look up the route whenever both ends are chosen.
  useEffect(() => {
    setTrip(null);
    setError(null);
    setReportingId(null);
    if (!from || !to) return;
    let cancelled = false;
    setLoading(true);
    const level = demandLevel(new Date());
    setDemand(level);
    getTrip(from, to, trafficFactor(level))
      .then((result) => !cancelled && setTrip(result))
      .catch(() => !cancelled && setError("Couldn't find a driving route. Try again in a moment."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [from, to]);

  const airport = !!from && !!to && (isAirport(from) || isAirport(to));
  const estimates = trip
    ? estimateAll(trip, undefined, bigCar ? 5 : 1, { demand, airport })
    : [];

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Rideshare</Text>
      <Text style={styles.subtitle}>Compare Uber, Lyft and taxi fares in Edmonton.</Text>

      <PlaceField label="From" placeholder="Pickup address or place" place={from} onChange={setFrom} />
      <PlaceField label="To" placeholder="Drop-off address or place" place={to} onChange={setTo} />

      <View style={styles.toggleRow}>
        {[
          { label: 'Any car', value: false },
          { label: '5+ seats', value: true },
        ].map((option) => (
          <Pressable
            key={option.label}
            style={[styles.toggle, bigCar === option.value && styles.toggleOn]}
            onPress={() => setBigCar(option.value)}
          >
            <Text style={[styles.toggleText, bigCar === option.value && styles.toggleTextOn]}>
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading && <ActivityIndicator style={styles.spinner} />}
      {error && <Text style={styles.error}>{error}</Text>}

      {trip && from && to && (
        <>
          <Text style={styles.tripSummary}>
            About {trip.distanceKm.toFixed(1)} km, {trip.durationMin} min
            {airport ? ' · includes the $3.25 airport fee for Uber and Lyft' : ''}
          </Text>
          {demand === 'busy' && (
            <Text style={styles.busy}>
              Busy time: Uber and Lyft often raise prices now, so the high end of each range
              is more likely.
            </Text>
          )}
          {estimates.map((estimate, index) => {
            const { service } = estimate;
            const link = bookingLink(service, from, to);
            return (
              <View key={service.id}>
                <EstimateRow
                  estimate={estimate}
                  cheapest={index === 0}
                  link={link}
                  onOpen={() => {
                    Linking.openURL(link.url);
                    // Taxi fares come from the City's meter rates, so there's nothing to check.
                    if (service.provider !== 'taxi') setReportingId(service.id);
                  }}
                />
                {reportingId === service.id && (
                  <ReportPrice
                    appName={service.provider === 'uber' ? 'Uber' : 'Lyft'}
                    makeReport={(price) => buildReport(estimate, price, trip, from, to)}
                    onClose={() => setReportingId(null)}
                  />
                )}
              </View>
            );
          })}
          <Text style={styles.footnote}>
            Tap a fare to open that app with your trip filled in. Prices are estimates before
            tips. Uber and Lyft charge more when busy (surge pricing), so check the app before
            you book, and tell us what it showed to make these estimates better. Taxi prices use
            the City of Edmonton meter rates.
          </Text>
        </>
      )}
    </ScrollView>
  );
}

function EstimateRow({
  estimate,
  cheapest,
  link,
  onOpen,
}: {
  estimate: FareEstimate;
  cheapest: boolean;
  link: BookingLink;
  onOpen: () => void;
}) {
  const { service } = estimate;
  // The whole card is a button, so tapping anywhere on a fare opens the app.
  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        cheapest && styles.cardCheapest,
        pressed && styles.cardPressed,
      ]}
      onPress={onOpen}
      accessibilityRole="link"
      accessibilityLabel={`${link.label}, about ${money(estimate.fare)}`}
    >
      <View style={styles.cardText}>
        <Text style={styles.serviceName}>
          {service.name}
          {cheapest ? '  · Cheapest' : ''}
        </Text>
        <Text style={styles.fare}>{money(estimate.fare)}</Text>
        <Text style={styles.range}>
          Likely {money(estimate.low)} – {money(estimate.high)} · {service.seats} seats
        </Text>
      </View>
      <View style={styles.openButton}>
        <Text style={styles.openButtonText}>{link.label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingTop: 64,
    paddingBottom: 48,
    // Keep a phone-width column on wide screens such as desktop browsers.
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  title: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 15, color: '#555', marginTop: 4, marginBottom: 24 },
  toggleRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  toggle: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  toggleOn: { backgroundColor: '#222', borderColor: '#222' },
  toggleText: { fontWeight: '600', color: '#333' },
  toggleTextOn: { color: '#fff' },
  spinner: { marginTop: 24 },
  error: { color: '#a33', marginTop: 12 },
  tripSummary: { fontSize: 14, color: '#555', marginBottom: 12 },
  busy: {
    fontSize: 13,
    color: '#8a5a00',
    backgroundColor: '#fff6e0',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e2e2',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  cardCheapest: { borderColor: '#1a7f37', borderWidth: 2 },
  cardPressed: { opacity: 0.6 },
  cardText: { flex: 1 },
  serviceName: { fontSize: 15, fontWeight: '600' },
  fare: { fontSize: 24, fontWeight: '700', marginTop: 2 },
  range: { fontSize: 13, color: '#666', marginTop: 2 },
  openButton: {
    backgroundColor: '#222',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  openButtonText: { color: '#fff', fontWeight: '600' },
  footnote: { fontSize: 12, color: '#777', marginTop: 12, lineHeight: 17 },
});
