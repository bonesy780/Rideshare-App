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

export function parseSearchResults(results: NominatimResult[]): Place[] {
  return results
    .map((result) => {
      const parts = result.display_name.split(',').map((part) => part.trim());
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

export async function searchPlaces(
  query: string,
  near?: { latitude: number; longitude: number } | null,
): Promise<Place[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  // Browsers identify the site themselves and can block a custom User-Agent
  // header on cross-site requests, so only the phone apps send one.
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (typeof document === 'undefined') headers['User-Agent'] = USER_AGENT;
  const response = await fetch(buildSearchUrl(trimmed, near), { headers });
  if (!response.ok) {
    throw new Error(`Address search failed (${response.status})`);
  }
  return parseSearchResults(await response.json());
}
