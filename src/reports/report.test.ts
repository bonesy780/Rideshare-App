/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { estimateAll } from '../fares/estimate';
import { buildReport, buildSubmitRequest, parsePrice, submitReport } from './report';

const from = { name: 'A', address: 'A', latitude: 53.54443, longitude: -113.49091 };
const to = { name: 'B', address: 'B', latitude: 53.56271, longitude: -113.50652 };

test('prices are read the way riders type them', () => {
  assert.equal(parsePrice('19.93'), 19.93);
  assert.equal(parsePrice('$19.93'), 19.93);
  assert.equal(parsePrice(' 20 '), 20);
  assert.equal(parsePrice('abc'), null);
  assert.equal(parsePrice('19.999'), null);
  assert.equal(parsePrice('1'), null);
  assert.equal(parsePrice('900'), null);
});

test('reports round locations to about a kilometre', () => {
  const trip = { distanceKm: 4.2, durationMin: 11 };
  const estimate = estimateAll(trip).find((e) => e.service.id === 'lyft')!;
  const report = buildReport(estimate, 10.5, trip, from, to, new Date('2026-12-14T01:00:00Z'));
  assert.equal(report.service_id, 'lyft');
  assert.equal(report.quoted_price, 10.5);
  assert.equal(report.estimated_price, estimate.fare);
  assert.equal(report.pickup_lat, 53.54);
  assert.equal(report.dropoff_lng, -113.51);
  assert.equal(report.reported_at, '2026-12-14T01:00:00.000Z');
});

test('reports are sent to the Supabase table with the public key', () => {
  const trip = { distanceKm: 4.2, durationMin: 11 };
  const estimate = estimateAll(trip)[0];
  const report = buildReport(estimate, 10, trip, from, to);
  const { url, init } = buildSubmitRequest(report, { url: 'https://x.supabase.co', anonKey: 'k' });
  assert.equal(url, 'https://x.supabase.co/rest/v1/fare_reports');
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.apikey, 'k');
  assert.deepEqual(JSON.parse(init.body), report);
});

test('without a database set up, reports are not sent', async () => {
  const trip = { distanceKm: 4.2, durationMin: 11 };
  const report = buildReport(estimateAll(trip)[0], 10, trip, from, to);
  assert.equal(await submitReport(report, null), 'not-configured');
});
