import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ScrollViewInstance } from 'react-native';

import { BookingLink, bookingLink } from '../booking/links';
import { Car } from '../art/Car';
import { PhotoBackdrop } from '../art/PhotoBackdrop';
import { HeroScene } from '../art/HeroScene';
import { LoadingRoad } from '../art/LoadingRoad';
import { PlaceField } from '../components/PlaceField';
import { ReportPrice } from '../components/ReportPrice';
import { DemandLevel, demandLevel, trafficFactor } from '../fares/demand';
import { FareEstimate, quoteTrip, Trip } from '../fares/estimate';
import { findMarket } from '../fares/markets';
import { getTrip } from '../places/route';
import { Place } from '../places/types';
import { buildReport } from '../reports/report';
import { colors, onProviderColors, providerColors } from '../theme';

const money = (amount: number) => `$${amount.toFixed(2)}`;
// Clear the trip when the app comes back after this long in the background.
const CLEAR_AFTER_MS = 10 * 60 * 1000;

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

  // Each visit starts fresh. Nothing about a search is saved, and if the page
  // is reopened from the browser's back/forward cache or the app comes back
  // after a while away, the last trip is cleared so the next person to pick
  // up the phone doesn't see it.
  const [visit, setVisit] = useState(0);
  const hiddenAt = useRef<number | null>(null);
  const scroller = useRef<ScrollViewInstance>(null);
  const columnY = useRef(0);
  useEffect(() => {
    const startOver = () => {
      setFrom(null);
      setTo(null);
      setBigCar(false);
      setVisit((n) => n + 1);
    };
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        hiddenAt.current = Date.now();
      } else if (hiddenAt.current && Date.now() - hiddenAt.current > CLEAR_AFTER_MS) {
        startOver();
      }
    });
    const onPageShow = (event: { persisted?: boolean }) => event.persisted && startOver();
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('pageshow', onPageShow);
    }
    return () => {
      appState.remove();
      if (typeof window !== 'undefined' && window.removeEventListener) {
        window.removeEventListener('pageshow', onPageShow);
      }
    };
  }, []);

  // Look up the route whenever both ends are chosen.
  useEffect(() => {
    setTrip(null);
    setError(null);
    setReportingId(null);
    if (!from || !to) return;
    let cancelled = false;
    setLoading(true);
    const market = findMarket(from);
    const level = demandLevel(new Date(), market.timeZone);
    setDemand(level);
    getTrip(from, to, trafficFactor(level) * (market.trafficScale ?? 1))
      .then((result) => !cancelled && setTrip(result))
      .catch(() => !cancelled && setError("Couldn't find a driving route. Try again in a moment."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [from, to]);

  const quote =
    trip && from && to ? quoteTrip(from, to, trip, { minSeats: bigCar ? 5 : 1, demand }) : null;
  const estimates = quote?.estimates ?? [];
  const market = quote?.market;
  const airport = quote?.airport;

  return (
    <View style={styles.page}>
      <PhotoBackdrop />
      <ScrollView
        ref={scroller}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <HeroScene />
        <View style={styles.column} onLayout={(e) => (columnY.current = e.nativeEvent.layout.y)}>
          <SectionTitle>Where to?</SectionTitle>
          <View style={styles.glassCard}>
            <PlaceField
              key={`from-${visit}`}
              label="Pickup"
              placeholder="Pickup address or place"
              place={from}
              onChange={setFrom}
              offerMyLocation
            />
            <PlaceField
              key={`to-${visit}`}
              label="Drop-off"
              placeholder="Drop-off address or place"
              place={to}
              onChange={setTo}
              near={from}
            />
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
          </View>

          {loading && <LoadingRoad />}
          {error && <Text style={styles.error}>{error}</Text>}

          {trip && from && to && (
            <>
              <View
                onLayout={(e) => {
                  // Bring the prices into view as soon as they're ready.
                  scroller.current?.scrollTo({
                    y: Math.max(0, columnY.current + e.nativeEvent.layout.y - 12),
                    animated: true,
                  });
                }}
              />
              <SectionTitle>Pick your ride</SectionTitle>
              <View style={styles.chips}>
                <Chip>{trip.distanceKm.toFixed(1)} km</Chip>
                <Chip>{trip.durationMin} min</Chip>
                {market && (
                  <Chip>
                    {market.fallback ? 'Rough prices' : market.name} · {market.currency}
                  </Chip>
                )}
                {airport && airport.rideshareFee > 0 && (
                  <Chip>
                    +{money(airport.rideshareFee)} {airport.code} fee
                  </Chip>
                )}
                {demand === 'busy' && <Chip tone="warn">Busy time: surge likely</Chip>}
              </View>
              {estimates.map((estimate, index) => {
                const { service } = estimate;
                const link = bookingLink(
                  service,
                  from,
                  to,
                  market && !market.fallback ? market.name : from.address,
                );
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
                {' '}
                {market?.taxiSource ?? 'local meter rates'}.
              </Text>
            </>
          )}

          {!trip && !loading && (
            <View style={styles.howItWorks}>
              {[
                ['1', 'Search your pickup and drop-off'],
                ['2', 'See Uber, Lyft and cabs side by side'],
                ['3', 'Tap the cheapest and ride'],
              ].map(([n, text]) => (
                <View key={n} style={styles.step}>
                  <Text style={styles.stepNumber}>{n}</Text>
                  <Text style={styles.stepText}>{text}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <View style={styles.sectionTitle}>
      <View style={styles.sectionStripe} />
      <View style={[styles.sectionStripe, styles.sectionStripePink]} />
      <Text style={styles.sectionText}>{children.toUpperCase()}</Text>
    </View>
  );
}

function Chip({ children, tone }: { children: React.ReactNode; tone?: 'warn' }) {
  return (
    <View style={[styles.chip, tone === 'warn' && styles.chipWarn]}>
      <Text style={[styles.chipText, tone === 'warn' && styles.chipTextWarn]}>{children}</Text>
    </View>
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
        {
          borderColor: cheapest ? colors.cheapest : accent,
          shadowColor: cheapest ? colors.cheapest : accent,
        },
        pressed && styles.cardPressed,
      ]}
      onPress={onOpen}
      accessibilityRole="link"
      accessibilityLabel={`${link.label}, about ${money(estimate.fare)}`}
    >
      {cheapest && (
        <View style={styles.bestDeal}>
          <Text style={styles.bestDealText}>BEST DEAL</Text>
        </View>
      )}
      <View style={styles.cardTop}>
        <Car color={accent} width={96} taxi={service.provider === 'taxi'} speed={cheapest} />
        <View style={styles.cardText}>
          <Text style={styles.serviceName}>{service.name}</Text>
          <Text style={styles.seats}>{service.seats} seats</Text>
        </View>
      </View>
      <View style={styles.cardBottom}>
        <View>
          <Text style={styles.fare}>{money(estimate.fare)}</Text>
          <Text style={styles.range}>
            Likely {money(estimate.low)} – {money(estimate.high)}
          </Text>
        </View>
        <View style={[styles.openButton, { backgroundColor: accent }]}>
          <Text style={[styles.openButtonText, { color: onProviderColors[service.provider] }]}>
            {link.label} ›
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.night },
  container: { paddingBottom: 56 },
  // Keep a phone-width column on wide screens such as desktop browsers; the
  // banner above it still runs the full width.
  column: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 16 },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 10,
    marginTop: 6,
  },
  sectionStripe: {
    width: 14,
    height: 18,
    backgroundColor: colors.taxi,
    transform: [{ skewX: '-20deg' }],
  },
  sectionStripePink: { backgroundColor: colors.lyft, marginRight: 8 },
  sectionText: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1,
  },
  glassCard: {
    backgroundColor: colors.glass,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    padding: 16,
    marginBottom: 18,
  },
  toggleRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  toggle: {
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  toggleOn: { backgroundColor: colors.taxi, borderColor: colors.taxi },
  toggleText: { fontWeight: '800', color: colors.muted },
  toggleTextOn: { color: colors.onTaxi },
  error: { color: colors.danger, marginTop: 4, marginBottom: 12, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  chip: {
    backgroundColor: 'rgba(56, 225, 255, 0.12)',
    borderColor: 'rgba(56, 225, 255, 0.45)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipWarn: { backgroundColor: 'rgba(255, 199, 44, 0.14)', borderColor: colors.taxi },
  chipText: { color: colors.cyan, fontWeight: '700', fontSize: 13 },
  chipTextWarn: { color: colors.taxi },
  card: {
    backgroundColor: colors.glass,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
    marginBottom: 14,
    shadowOpacity: 0.55,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  cardPressed: { opacity: 0.8, transform: [{ scale: 0.985 }] },
  bestDeal: {
    position: 'absolute',
    top: -1,
    right: 16,
    backgroundColor: colors.cheapest,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  bestDealText: { color: colors.ink, fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardText: { flex: 1 },
  serviceName: { color: colors.text, fontSize: 17, fontWeight: '800' },
  seats: { color: colors.faint, fontSize: 13, marginTop: 2, fontWeight: '600' },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  fare: { color: colors.text, fontSize: 32, fontWeight: '900', fontStyle: 'italic' },
  range: { color: colors.muted, fontSize: 13, marginTop: 1 },
  openButton: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 },
  openButtonText: { fontWeight: '800' },
  footnote: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 8,
    lineHeight: 17,
    backgroundColor: 'rgba(11, 16, 39, 0.75)',
    borderRadius: 12,
    padding: 12,
  },
  howItWorks: { gap: 10, marginTop: 4 },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(22, 30, 66, 0.6)',
    borderRadius: 14,
    padding: 12,
  },
  stepNumber: {
    width: 30,
    height: 30,
    borderRadius: 15,
    textAlign: 'center',
    lineHeight: 30,
    backgroundColor: colors.lyft,
    color: '#fff',
    fontWeight: '900',
    overflow: 'hidden',
  },
  stepText: { color: colors.text, fontWeight: '700', fontSize: 15, flex: 1 },
});
