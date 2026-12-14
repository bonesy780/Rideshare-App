/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bookingLink, lyftLink, taxiLink, uberLink } from '../booking/links';
import { EDMONTON_SERVICES } from '../fares/rates';
import { airportsFirst, buildSearchUrl, parsePhotonResults, parseSearchResults, searchVariants } from './geocode';
import { buildRouteUrl, isAirport, parseRoute } from './route';
import { Place } from './types';

const downtown: Place = {
  name: 'Churchill Square',
  address: 'Churchill Square, Downtown, Edmonton',
  latitude: 53.5444,
  longitude: -113.4909,
};
const kingsway: Place = {
  name: 'Kingsway Mall',
  address: 'Kingsway Mall, Kingsway NW, Edmonton',
  latitude: 53.5627,
  longitude: -113.5065,
};

test('address search covers the US, Canada and Mexico', () => {
  const url = new URL(buildSearchUrl('Kingsway Mall'));
  assert.equal(url.searchParams.get('q'), 'Kingsway Mall');
  assert.equal(url.searchParams.get('countrycodes'), 'us,ca,mx');
  assert.equal(url.searchParams.get('viewbox'), null);
});

test('address search ranks results near the pickup first without excluding others', () => {
  const url = new URL(buildSearchUrl('Union Station', downtown));
  const [west, north, east, south] = url.searchParams.get('viewbox')!.split(',').map(Number);
  assert.ok(west < downtown.longitude && downtown.longitude < east);
  assert.ok(south < downtown.latitude && downtown.latitude < north);
  assert.equal(url.searchParams.get('bounded'), '0');
});

test('search results keep the country code', () => {
  const [place] = parseSearchResults([
    { lat: '43.65', lon: '-79.38', display_name: 'Union Station, Toronto', address: { country_code: 'ca' } },
  ]);
  assert.equal(place.countryCode, 'ca');
});

test('search results become places, skipping bad coordinates', () => {
  const places = parseSearchResults([
    {
      lat: '53.5627',
      lon: '-113.5065',
      name: 'Kingsway Mall',
      display_name: 'Kingsway Mall, 109 Street NW, Spruce Avenue, Edmonton, Alberta, Canada',
    },
    { lat: 'x', lon: '-113', display_name: 'Broken' },
  ]);
  assert.equal(places.length, 1);
  assert.equal(places[0].name, 'Kingsway Mall');
  assert.equal(places[0].address, 'Kingsway Mall, 109 Street NW, Spruce Avenue, Edmonton');
  assert.equal(places[0].latitude, 53.5627);
});

test('search result without a name uses the first part of the address', () => {
  const [place] = parseSearchResults([
    { lat: '53.5', lon: '-113.5', display_name: '10220 104 Avenue NW, Downtown, Edmonton' },
  ]);
  assert.equal(place.name, '10220 104 Avenue NW');
});

test('route URL puts longitude before latitude', () => {
  assert.ok(buildRouteUrl(downtown, kingsway).includes('/-113.4909,53.5444;-113.5065,53.5627?'));
});

test('route converts metres and seconds, adding time for city traffic', () => {
  const trip = parseRoute({ code: 'Ok', routes: [{ distance: 4237, duration: 480 }] }, 1.25);
  assert.equal(trip.distanceKm, 4.24);
  assert.equal(trip.durationMin, 10);
  const offPeak = parseRoute({ code: 'Ok', routes: [{ distance: 4237, duration: 480 }] });
  assert.equal(offPeak.durationMin, 9);
});

test('route with no result is an error', () => {
  assert.throws(() => parseRoute({ code: 'NoRoute', routes: [] }));
});

test('Uber link fills in pickup and drop-off', () => {
  const url = new URL(uberLink(downtown, kingsway));
  assert.equal(url.host, 'm.uber.com');
  assert.equal(url.searchParams.get('action'), 'setPickup');
  assert.equal(url.searchParams.get('pickup[latitude]'), '53.5444');
  assert.equal(url.searchParams.get('dropoff[longitude]'), '-113.5065');
  assert.equal(url.searchParams.get('dropoff[nickname]'), 'Kingsway Mall');
});

test('Lyft link fills in pickup and destination', () => {
  const url = new URL(lyftLink(downtown, kingsway));
  assert.equal(url.host, 'lyft.com');
  assert.equal(url.searchParams.get('pickup[longitude]'), '-113.4909');
  assert.equal(url.searchParams.get('destination[latitude]'), '53.5627');
});

test('taxi link searches maps for Edmonton taxi companies', () => {
  const url = new URL(taxiLink());
  assert.equal(url.host, 'www.google.com');
  assert.equal(url.searchParams.get('query'), 'taxi Edmonton');
});

test('every service has a booking link named after its app', () => {
  const expected = { uber: 'Book on Uber', lyft: 'Book on Lyft', taxi: 'Find a taxi' };
  for (const service of EDMONTON_SERVICES) {
    const link = bookingLink(service, downtown, kingsway);
    assert.ok(link.url.startsWith('https://'), service.id);
    assert.equal(link.label, expected[service.provider], service.id);
  }
});

test('airport is recognised near the terminal only', () => {
  const terminal = { ...downtown, latitude: 53.3097, longitude: -113.58 };
  const nearby = { ...downtown, latitude: 53.31, longitude: -113.6 };
  assert.ok(isAirport(terminal));
  assert.ok(isAirport(nearby));
  assert.ok(!isAirport(downtown));
  assert.ok(!isAirport(kingsway));
});

test('numbered streets are retried as ordinals, then without the house number', () => {
  assert.deepEqual(searchVariants('4341 north 70 street scottsdale'), [
    '4341 north 70 street scottsdale',
    '4341 north 70th street scottsdale',
    'north 70th street scottsdale',
  ]);
  assert.deepEqual(searchVariants('  10220  104 Ave NW Edmonton'), [
    '10220 104 Ave NW Edmonton',
    '10220 104th Ave NW Edmonton',
    '104th Ave NW Edmonton',
  ]);
  assert.deepEqual(searchVariants('1 W 11 St'), ['1 W 11 St', '1 W 11th St', 'W 11th St']);
  assert.deepEqual(searchVariants('YVR'), ['YVR']);
  assert.deepEqual(searchVariants('22 Main St'), ['22 Main St']);
});

test('Photon results become places in the US, Canada and Mexico only', () => {
  const places = parsePhotonResults([
    {
      geometry: { coordinates: [-111.9297, 33.4983] },
      properties: { housenumber: '4341', street: 'North 70th Street', city: 'Scottsdale', state: 'Arizona', countrycode: 'US' },
    },
    { geometry: { coordinates: [2.35, 48.85] }, properties: { name: 'Paris', countrycode: 'FR' } },
  ]);
  assert.equal(places.length, 1);
  assert.equal(places[0].name, '4341 North 70th Street');
  assert.equal(places[0].address, 'Scottsdale, Arizona');
  assert.equal(places[0].countryCode, 'us');
  assert.equal(places[0].latitude, 33.4983);
});

test('a house number joins its street in the address', () => {
  const [place] = parseSearchResults([
    {
      lat: '33.4983',
      lon: '-111.9297',
      display_name: '4341, North 70th Street, Scottsdale, Maricopa County, Arizona, United States',
    },
  ]);
  assert.equal(place.name, '4341 North 70th Street');
  assert.equal(place.address, '4341 North 70th Street, Scottsdale, Maricopa County, Arizona');
});

test('airport searches list the airport before roads named after it', () => {
  const road = { lat: '32.8', lon: '-97.2', display_name: 'Airport Freeway, Fort Worth', category: 'highway', type: 'trunk' };
  const dfw = { lat: '32.8998', lon: '-97.0403', display_name: 'Dallas Fort Worth International Airport, Texas', category: 'aeroway', type: 'aerodrome' };
  assert.deepEqual(airportsFirst('dallas fort worth airport', [road, dfw]), [dfw, road]);
  assert.deepEqual(airportsFirst('airport freeway', [road, dfw]).length, 2);
  assert.deepEqual(airportsFirst('main street', [road, dfw]), [road, dfw]);
});
