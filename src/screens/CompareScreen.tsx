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
import { CarIcon } from '../components/CarIcon';
import { HeroScene } from '../components/HeroScene';
import { PlaceField } from '../components/PlaceField';
import { ReportPrice } from '../components/ReportPrice';
import { DemandLevel, demandLevel, trafficFactor } from '../fares/demand';
import { estimateAll, FareEstimate, Trip } from '../fares/estimate';
import { getTrip, isAirport } from '../places/route';
import { Place } from '../places/types';
import { buildReport } from '../reports/report';
import { colors, providerColors } from '../theme';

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
  const estimates = trip ? estimateAll(trip, undefined, bigCar ? 5 : 1, { demand, airport }) : [];

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <HeroScene />
      <View style={styles.body}>
        <View style={styles.tripCard}>
          <PlaceField
            label="From"
            placeholder="Pickup address or place"
            place={from}
            onChange={setFrom}
          />
          <PlaceField
            label="To"
            placeholder="Drop-off address or place"
            place={to}
            onChange={setTo}
          />
        </View>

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
                Busy time: Uber and Lyft often raise prices now, so the high end of each range is
                more likely.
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
              tips. Uber and Lyft charge more when busy (surge pricing), so check the app before you
              book, and tell us what it showed to make these estimates better. Taxi prices use the
              City of Edmonton meter rates.
            </Text>
          </>
        )}
      </View>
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
  const accent = providerColors[service.provider];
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
      <View style={[styles.stripe, { backgroundColor: accent }]} />
      <View style={styles.cardText}>
        <View style={styles.nameRow}>
          <CarIcon
            color={service.provider === 'uber' ? colors.ink : accent}
            taxi={service.provider === 'taxi'}
            size={34}
          />
          <Text style={styles.serviceName}>{service.name}</Text>
          {cheapest && (
            <View style={styles.cheapestBadge}>
              <Text style={styles.cheapestText}>CHEAPEST</Text>
            </View>
          )}
        </View>
        <Text style={styles.fare}>{money(estimate.fare)}</Text>
        <Text style={styles.range}>
          Likely {money(estimate.low)} – {money(estimate.high)} · {service.seats} seats
        </Text>
      </View>
      <View style={[styles.openButton, { backgroundColor: accent }]}>
        <Text style={[styles.openButtonText, service.provider === 'taxi' && { color: colors.ink }]}>
          {link.label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: colors.page },
  container: {
    paddingBottom: 48,
    // Keep a phone-width column on wide screens such as desktop browsers.
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  body: { paddingHorizontal: 16 },
  tripCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    paddingBottom: 4,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  toggleRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  toggle: {
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  toggleOn: { backgroundColor: colors.night, borderColor: colors.night },
  toggleText: { fontWeight: '700', color: colors.ink },
  toggleTextOn: { color: colors.taxi },
  spinner: { marginTop: 24 },
  error: { color: '#b3261e', marginTop: 12 },
  tripSummary: { fontSize: 14, color: colors.muted, marginBottom: 12, fontWeight: '600' },
  busy: {
    fontSize: 13,
    color: '#8a5a00',
    backgroundColor: '#fff0c2',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 16,
    paddingVertical: 14,
    paddingRight: 14,
    paddingLeft: 18,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.line,
  },
  cardCheapest: { borderColor: colors.cheapest, borderWidth: 2 },
  cardPressed: { opacity: 0.7, transform: [{ scale: 0.99 }] },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 6 },
  cardText: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  serviceName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  cheapestBadge: {
    backgroundColor: colors.cheapest,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  cheapestText: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  fare: { fontSize: 28, fontWeight: '800', marginTop: 4, color: colors.ink },
  range: { fontSize: 13, color: colors.muted, marginTop: 2 },
  openButton: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  openButtonText: { color: '#fff', fontWeight: '700' },
  footnote: { fontSize: 12, color: colors.muted, marginTop: 12, lineHeight: 17 },
});
