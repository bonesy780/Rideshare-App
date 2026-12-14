import { Place } from './types';

// Address search uses OpenStreetMap's free Nominatim service, which needs no
// API key. Its usage policy allows about one search per second and asks apps
// to identify themselves, which is fine for testing with friends. Before a
// public launch, switch to a paid provider such as Google Places or Mapbox.
// https://operations.osmfoundation.org/policies/nominatim/
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const USER_AGENT = 'rideshare-app (github.com/bonesy780/rideshare-app)';

// The app prices trips in the US, Canada and Mexico (see src/fares/markets.ts).
const COUNTRY_CODES = 'us,ca,mx';

// Once one end of the trip is known, results near it come first. Degrees
// either side of that place; about 70 km north-south.
const NEAR_DEGREES = 0.6;

type NominatimResult = {
  category?: string;
  type?: string;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  address?: { country_code?: string };
};

/** Search URL; `near` (e.g. the pickup) ranks nearby results first without excluding others. */
export function buildSearchUrl(
  query: string,
  near?: { latitude: number; longitude: number } | null,
): string {
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    limit: '5',
    addressdetails: '1',
    countrycodes: COUNTRY_CODES,
  });
  if (near) {
    // Order is west, north, east, south.
    const box = [
      near.longitude - NEAR_DEGREES,
      near.latitude + NEAR_DEGREES,
      near.longitude + NEAR_DEGREES,
      near.latitude - NEAR_DEGREES,
    ].map((n) => n.toFixed(4));
    params.set('viewbox', box.join(','));
    params.set('bounded', '0');
  }
  return `${NOMINATIM_URL}?${params.toString()}`;
}

const AIRPORT_QUERY = /\b(airport|a[ée]roport|aeropuerto)\b/i;

/** When the rider asks for an airport, put airports ahead of e.g. "Airport Freeway". */
export function airportsFirst(query: string, results: NominatimResult[]): NominatimResult[] {
  if (!AIRPORT_QUERY.test(query)) return results;
  const isAirport = (r: NominatimResult) => r.category === 'aeroway' && r.type === 'aerodrome';
  return [...results.filter(isAirport), ...results.filter((r) => !isAirport(r))];
}

export function parseSearchResults(results: NominatimResult[]): Place[] {
  return results
    .map((result) => {
      const parts = result.display_name.split(',').map((part) => part.trim());
      // "4341, North 70th Street, ..." reads better as "4341 North 70th Street, ...".
      if (parts.length > 1 && /^\d+[a-z]?$/i.test(parts[0])) parts.splice(0, 2, `${parts[0]} ${parts[1]}`);
      return {
        name: result.name || parts[0],
        address: parts.slice(0, 4).join(', '),
        latitude: Number(result.lat),
        longitude: Number(result.lon),
        ...(result.address?.country_code ? { countryCode: result.address.country_code } : {}),
      };
    })
    .filter((place) => Number.isFinite(place.latitude) && Number.isFinite(place.longitude));
}

const PHOTON_URL = 'https://photon.komoot.io/api/';
const COUNTRIES = COUNTRY_CODES.split(',');
const ORDINAL_STREET =
  /(\s)(\d+)\s+(street|st|avenue|ave|road|rd|drive|dr|place|pl|way|terrace|ter|lane|ln|boulevard|blvd|court|ct|parkway|pkwy)\b/gi;

function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${suffix}`;
}

/**
 * Other ways to write the same search, tried in order when one finds nothing:
 * numbered streets as ordinals ("north 70 street" -> "north 70th street", as
 * US maps name them), then the street without the house number, so a rider
 * at least lands on the right street.
 */
export function searchVariants(query: string): string[] {
  const cleaned = query.trim().replace(/\s+/g, ' ');
  const variants = [cleaned];
  const ordinals = cleaned.replace(ORDINAL_STREET, (_m, space: string, n: string, kind: string) =>
    `${space}${ordinal(Number(n))} ${kind}`,
  );
  if (ordinals !== cleaned) variants.push(ordinals);
  const withoutNumber = ordinals.replace(/^\d+[a-z]?\s+/i, '');
  // Only when enough is left to pin the street down (e.g. not just "Main St").
  if (withoutNumber !== ordinals && withoutNumber.split(' ').length >= 3) variants.push(withoutNumber);
  return variants;
}

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    housenumber?: string;
    street?: string;
    city?: string;
    state?: string;
    countrycode?: string;
  };
};

/** Photon (also OpenStreetMap, more forgiving of how an address is typed) results as places. */
export function parsePhotonResults(features: PhotonFeature[]): Place[] {
  return features
    .filter((f) => COUNTRIES.includes((f.properties.countrycode ?? '').toLowerCase()))
    .map((f) => {
      const p = f.properties;
      const street = [p.housenumber, p.street].filter(Boolean).join(' ');
      const name = p.name || street || p.city || 'Selected place';
      const address = [p.name && street ? street : null, p.city, p.state]
        .filter(Boolean)
        .join(', ');
      return {
        name,
        address: address || name,
        latitude: f.geometry.coordinates[1],
        longitude: f.geometry.coordinates[0],
        countryCode: (p.countrycode ?? '').toLowerCase(),
      };
    })
    .filter((place) => Number.isFinite(place.latitude) && Number.isFinite(place.longitude));
}

// Roughly the US, Canada and Mexico, so suggestions don't wander overseas.
const NORTH_AMERICA_BBOX = '-170,14,-50,72';

export function buildPhotonUrl(query: string, near?: { latitude: number; longitude: number } | null) {
  const params = new URLSearchParams({ q: query, limit: '10', lang: 'en', bbox: NORTH_AMERICA_BBOX });
  if (near) {
    params.set('lat', near.latitude.toFixed(4));
    params.set('lon', near.longitude.toFixed(4));
  }
  return `${PHOTON_URL}?${params.toString()}`;
}

/**
 * Suggestions while the rider types, for the drop-down. Photon is built for
 * search-as-you-type (Nominatim's policy forbids it). Results near `near`
 * come first.
 */
export async function suggestPlaces(
  query: string,
  near?: { latitude: number; longitude: number } | null,
  signal?: AbortSignal,
): Promise<Place[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];
  const response = await fetch(buildPhotonUrl(trimmed, near), {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw new Error(`Suggestions failed (${response.status})`);
  const places = parsePhotonResults((await response.json()).features ?? []);
  // The same spot can come back twice (a building and its address).
  const seen = new Set<string>();
  return places
    .filter((p) => {
      const key = `${p.latitude.toFixed(4)},${p.longitude.toFixed(4)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function searchPlaces(
  query: string,
  near?: { latitude: number; longitude: number } | null,
): Promise<Place[]> {
  const variants = searchVariants(query);
  if (!variants[0]) return [];
  // Browsers identify the site themselves and can block a custom User-Agent
  // header on cross-site requests, so only the phone apps send one.
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (typeof document === 'undefined') headers['User-Agent'] = USER_AGENT;

  let failures = 0;
  for (const [i, variant] of variants.entries()) {
    // Nominatim allows about one search a second.
    if (i > 0) await wait(1100);
    try {
      const response = await fetch(buildSearchUrl(variant, near), { headers });
      if (!response.ok) throw new Error(`Address search failed (${response.status})`);
      const places = parseSearchResults(airportsFirst(variant, await response.json()));
      if (places.length > 0) return places;
    } catch {
      failures += 1;
    }
  }

  // Last try: Photon copes better with loose wording and partial names.
  try {
    const response = await fetch(buildPhotonUrl(variants[0], near), { headers });
    if (!response.ok) throw new Error(`Address search failed (${response.status})`);
    return parsePhotonResults((await response.json()).features ?? []).slice(0, 5);
  } catch (error) {
    if (failures === variants.length) throw error;
    return [];
  }
}

const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';

export function buildReverseUrl(latitude: number, longitude: number): string {
  const params = new URLSearchParams({
    lat: latitude.toFixed(6),
    lon: longitude.toFixed(6),
    format: 'jsonv2',
    addressdetails: '1',
    zoom: '18',
  });
  return `${NOMINATIM_REVERSE_URL}?${params.toString()}`;
}

/** The rider's own position as a pickup, with the street address when it can be found. */
export async function placeAt(latitude: number, longitude: number): Promise<Place> {
  const place: Place = { name: 'My location', address: 'Current location', latitude, longitude };
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (typeof document === 'undefined') headers['User-Agent'] = USER_AGENT;
    const response = await fetch(buildReverseUrl(latitude, longitude), { headers });
    if (!response.ok) return place;
    const [found] = parseSearchResults([await response.json()].filter((r) => r && r.lat));
    if (!found) return place;
    return { ...place, address: found.address, ...(found.countryCode ? { countryCode: found.countryCode } : {}) };
  } catch {
    return place;
  }
}
