/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { demandLevel, rideshareBand, trafficFactor } from './demand';
import { AIRPORT_FEE, estimateFare } from './estimate';
import { EDMONTON_SERVICES } from './rates';

// A moment at the given Edmonton wall-clock time, whatever the UTC offset
// (it has been -7 and -6 in winter, depending on Alberta's clock rules).
function edmonton(local: string): Date {
  for (const offset of ['-06:00', '-07:00']) {
    const when = new Date(`${local}${offset}`);
    const hour = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Edmonton',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(when);
    if (Number(hour) === Number(local.slice(11, 13))) return when;
  }
  throw new Error(`No Edmonton offset matches ${local}`);
}

test('weekday rush hours are busy', () => {
  assert.equal(demandLevel(edmonton('2026-12-15T08:00:00')), 'busy');
  assert.equal(demandLevel(edmonton('2026-12-15T17:30:00')), 'busy');
});

test('Friday and Saturday late nights are busy, past midnight too', () => {
  assert.equal(demandLevel(edmonton('2026-12-18T23:00:00')), 'busy');
  assert.equal(demandLevel(edmonton('2026-12-19T02:00:00')), 'busy');
  assert.equal(demandLevel(edmonton('2026-12-20T01:30:00')), 'busy');
});

test('weekday small hours are quiet and middays are normal', () => {
  assert.equal(demandLevel(edmonton('2026-12-16T03:00:00')), 'quiet');
  assert.equal(demandLevel(edmonton('2026-12-16T13:00:00')), 'normal');
  assert.equal(demandLevel(edmonton('2026-12-13T19:26:00')), 'normal');
});

test('busier times mean slower trips and wider price ranges', () => {
  assert.ok(trafficFactor('quiet') < trafficFactor('normal'));
  assert.ok(trafficFactor('normal') < trafficFactor('busy'));
  assert.ok(rideshareBand('busy').high > rideshareBand('normal').high);
});

test('airport trips add the airport fee to Uber and Lyft only', () => {
  const trip = { distanceKm: 30, durationMin: 30 };
  const lyft = EDMONTON_SERVICES.find((s) => s.id === 'lyft')!;
  const taxi = EDMONTON_SERVICES.find((s) => s.id === 'taxi')!;
  const diff = estimateFare(trip, lyft, { airport: true }).fare - estimateFare(trip, lyft).fare;
  assert.ok(Math.abs(diff - AIRPORT_FEE) < 0.01);
  assert.equal(estimateFare(trip, taxi, { airport: true }).fare, estimateFare(trip, taxi).fare);
});
