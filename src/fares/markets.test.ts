/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { UBER_US_ROUTES } from './calibration';
import { estimateFare, quoteTrip } from './estimate';
import { airportAt, EDMONTON, findMarket, MARKETS, marketById } from './markets';
import { EDMONTON_SERVICES } from './rates';

const KM_PER_MILE = 1.609344;

const place = (latitude: number, longitude: number, countryCode?: string) => ({
  latitude,
  longitude,
  ...(countryCode ? { countryCode } : {}),
});

test('pickups are matched to their city', () => {
  assert.equal(findMarket(place(53.5444, -113.4909)).id, 'edmonton');
  assert.equal(findMarket(place(40.758, -73.9855)).id, 'new-york'); // Times Square
  assert.equal(findMarket(place(40.7357, -74.1724)).id, 'new-york'); // Newark
  assert.equal(findMarket(place(32.7555, -97.3308)).id, 'dallas'); // Fort Worth
  assert.equal(findMarket(place(37.8044, -122.2712)).id, 'san-francisco'); // Oakland
  assert.equal(findMarket(place(43.589, -79.6441)).id, 'toronto'); // Mississauga
  assert.equal(findMarket(place(45.5088, -73.554)).id, 'montreal');
  assert.equal(findMarket(place(19.4326, -99.1332)).id, 'mexico-city');
});

test('the country from the address search keeps border cities apart', () => {
  // Downtown Windsor, Ontario, a river's width from Detroit.
  const windsor = findMarket(place(42.3149, -83.0364, 'ca'));
  assert.equal(windsor.country, 'CA');
  assert.equal(windsor.currency, 'CAD');
  assert.equal(findMarket(place(42.3314, -83.0458, 'us')).id, 'detroit');
});

test('places outside every city get a rough national stand-in', () => {
  const ruralMontana = findMarket(place(47.0, -109.5, 'us'));
  assert.ok(ruralMontana.fallback);
  assert.equal(ruralMontana.currency, 'USD');
  const northernManitoba = findMarket(place(56.0, -96.0, 'ca'));
  assert.ok(northernManitoba.fallback);
  assert.equal(northernManitoba.currency, 'CAD');
  // Without a country code, the nearest market's country decides.
  assert.equal(findMarket(place(55.17, -118.8)).currency, 'CAD'); // Grande Prairie
});

test('every market is complete and sensible', () => {
  const ids = new Set<string>();
  for (const market of MARKETS) {
    assert.ok(!ids.has(market.id), `duplicate ${market.id}`);
    ids.add(market.id);
    assert.ok(market.services.some((s) => s.provider === 'uber'), market.id);
    assert.ok(market.services.some((s) => s.provider === 'taxi'), market.id);
    assert.equal(market.services.some((s) => s.provider === 'lyft'), market.country !== 'MX', market.id);
    assert.ok(market.radiusKm > 0 && market.airports.length > 0, market.id);
    assert.doesNotThrow(() => new Intl.DateTimeFormat('en', { timeZone: market.timeZone }), market.id);
    for (const a of market.airports) {
      // Airports sit inside their market, so trips there are priced by it.
      assert.equal(findMarket(a).id, market.id, `${a.code} in ${market.id}`);
    }
    // A 10 km, 20 minute trip lands in a believable band for the currency.
    const perUsd = { USD: 1, CAD: 1.38, MXN: 18 }[market.currency];
    for (const estimate of quoteTrip(market, market, { distanceKm: 10, durationMin: 20 }).estimates) {
      const usd = estimate.fare / perUsd;
      assert.ok(usd > 3 && usd < 70, `${market.id} ${estimate.service.id} ${estimate.fare}`);
      assert.ok(estimate.low <= estimate.fare && estimate.fare <= estimate.high);
    }
  }
  assert.ok(MARKETS.length >= 75);
});

test('Edmonton keeps the rates fitted to the real Lyft quote', () => {
  assert.equal(EDMONTON.services, EDMONTON_SERVICES);
  const lyft = EDMONTON_SERVICES.find((s) => s.id === 'lyft')!;
  // 1958 121 St SW to River Cree: Lyft quoted $19.93 on a quiet Sunday
  // evening, and a rider paid $29 on a Friday afternoon.
  const quiet = estimateFare({ distanceKm: 20.1, durationMin: 31 }, lyft, { demand: 'quiet' });
  assert.ok(quiet.low <= 19.93 && 19.93 <= quiet.high, `${quiet.low}-${quiet.high}`);
});

test('US estimates track the average prices Uber publishes for each city', () => {
  const errors: number[] = [];
  for (const row of UBER_US_ROUTES) {
    const market = marketById(row.market)!;
    assert.ok(market, row.market);
    const uberx = market.services.find((s) => s.id === 'uberx')!;
    const fee = row.airport ? market.airports[0].rideshareFee : undefined;
    const trip = { distanceKm: row.miles * KM_PER_MILE, durationMin: row.minutes };
    const fare = estimateFare(trip, uberx, { airportFee: fee }).fare;
    const error = (fare - row.price) / row.price;
    errors.push(Math.abs(error));
    // Single routes swing (pickup surges, tolls), but none should be far off.
    assert.ok(Math.abs(error) < 0.45, `${row.market} ${row.route}: ${fare} vs ${row.price}`);
  }
  const mean = errors.reduce((a, b) => a + b, 0) / errors.length;
  assert.ok(mean < 0.08, `mean error ${(mean * 100).toFixed(1)}%`);
  const within15 = errors.filter((e) => e <= 0.15).length / errors.length;
  assert.ok(within15 > 0.85, `${(within15 * 100).toFixed(0)}% within 15%`);
});

test('a short Chicago trip matches the city rate study', () => {
  // City of Chicago 2025 rideshare study: 3.2 mi, 15 min, $13.28 with tax.
  const chicago = marketById('chicago')!;
  const uberx = chicago.services.find((s) => s.id === 'uberx')!;
  const fare = estimateFare({ distanceKm: 3.2 * KM_PER_MILE, durationMin: 15 }, uberx).fare;
  assert.ok(Math.abs(fare - 13.28) / 13.28 < 0.1, `${fare}`);
});

test('quoting finds the airport and its fee', () => {
  const sea = marketById('seattle')!.airports[0];
  const downtown = place(47.6062, -122.3321);
  const quote = quoteTrip(sea, downtown, { distanceKm: 24, durationMin: 25 });
  assert.equal(quote.market.id, 'seattle');
  assert.equal(quote.airport?.code, 'SEA');
  assert.equal(airportAt(downtown, quote.market), null);
  // Uber's published SEA to downtown average is about $70.
  const uberx = quote.estimates.find((e) => e.service.id === 'uberx')!;
  assert.ok(uberx.fare > 60 && uberx.fare < 80, `${uberx.fare}`);
});

test('thinner evidence means wider ranges', () => {
  const trip = { distanceKm: 10, durationMin: 20 };
  const spread = (lat: number, lng: number, cc?: string) => {
    const e = quoteTrip(place(lat, lng, cc), place(lat, lng), trip).estimates.find(
      (x) => x.service.id === 'uberx',
    )!;
    return e.high / e.low;
  };
  const calibrated = spread(41.8781, -87.6298); // Chicago
  const estimated = spread(36.1627, -86.7816); // Nashville
  const fallback = spread(47.0, -109.5, 'us'); // rural Montana
  assert.ok(calibrated < estimated && estimated < fallback);
});

test('Canadian airport trips match the real prices riders pay', () => {
  // A rider paid CA$45 from YVR to the Westin Bayshore (about 15 km, 30 min
  // with traffic). The estimate's range must cover it.
  const yvr = place(49.1947, -123.1792, 'ca');
  const bayshore = place(49.2905, -123.1336, 'ca');
  const quote = quoteTrip(yvr, bayshore, { distanceKm: 15, durationMin: 30 });
  assert.equal(quote.airport?.code, 'YVR');
  const uberx = quote.estimates.find((e) => e.service.id === 'uberx')!;
  assert.ok(uberx.low <= 45 && 45 <= uberx.high, `${uberx.low}-${uberx.high}`);
  assert.ok(uberx.fare > 38, `fare ${uberx.fare}`);

  // Uber's published average UberX price, YVR to Vancouver: CA$39 for 12 km, 27 min.
  const average = quoteTrip(yvr, place(49.2827, -123.1207, 'ca'), { distanceKm: 12, durationMin: 27 });
  const fitted = average.estimates.find((e) => e.service.id === 'uberx')!.fare;
  assert.ok(Math.abs(fitted - 39) < 1, `fitted ${fitted}`);
  // And UberXL there averages CA$55.
  const fittedXl = average.estimates.find((e) => e.service.id === 'uberxl')!.fare;
  assert.ok(Math.abs(fittedXl - 55) < 1, `fitted XL ${fittedXl}`);

  // Every Canadian airport carries a premium above the US one.
  for (const market of MARKETS.filter((m) => m.country === 'CA')) {
    for (const airport of market.airports) assert.ok((airport.premium ?? 0) > 1.05, airport.code);
  }
});

test('downtown spots near a small airport are not airport trips', () => {
  const cnTower = { latitude: 43.6426, longitude: -79.3871, countryCode: 'ca', name: 'CN Tower', address: '290 Bremner Boulevard' };
  const pearson = { latitude: 43.6809, longitude: -79.6119, name: 'Toronto Pearson International Airport', address: 'Mississauga' };
  const quote = quoteTrip(cnTower, pearson, { distanceKm: 33, durationMin: 37 });
  assert.equal(quote.airport?.code, 'YYZ');
  // Billy Bishop itself still counts.
  const ytz = { latitude: 43.6285, longitude: -79.3958, name: 'Billy Bishop Toronto City Airport' };
  assert.equal(airportAt(ytz, quote.market)?.code, 'YTZ');
  // A big airport's own name counts a few km from its centre.
  const den = findMarket({ latitude: 39.74, longitude: -104.99 });
  assert.equal(airportAt({ latitude: 39.8617, longitude: -104.6731 + 0.05, name: 'Denver International Airport' }, den)?.code, 'DEN');
  assert.equal(airportAt({ latitude: 39.8617, longitude: -104.6731 + 0.05, name: 'Gaylord Rockies Resort' }, den), null);
});
