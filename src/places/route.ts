import { Trip } from '../fares/estimate';
import { Place } from './types';

// Driving distance and time come from the free OSRM demo server, which needs
// no API key but is meant for light use. Swap in Google or Mapbox directions
// before a public launch.
// https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server
const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving';

// OSRM assumes empty roads. City trips take longer with lights and traffic,
// so callers stretch its time with a factor from src/fares/demand.ts.
const DEFAULT_TRAFFIC_FACTOR = 1.15;

// Edmonton International Airport terminal.
const YEG = { latitude: 53.3097, longitude: -113.58 };
const AIRPORT_RADIUS_KM = 3;

type OsrmResponse = {
  code: string;
  routes?: { distance: number; duration: number }[];
};

export function buildRouteUrl(from: Place, to: Place): string {
  // OSRM takes longitude first.
  const coords = `${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
  return `${OSRM_URL}/${coords}?overview=false`;
}

export function parseRoute(response: OsrmResponse, trafficFactor = DEFAULT_TRAFFIC_FACTOR): Trip {
  const route = response.routes?.[0];
  if (response.code !== 'Ok' || !route) {
    throw new Error('No driving route found between those places');
  }
  return {
    distanceKm: Math.round(route.distance / 10) / 100,
    durationMin: Math.round((route.duration / 60) * trafficFactor),
  };
}

/** Straight-line distance in km between two places. */
export function distanceKm(a: Pick<Place, 'latitude' | 'longitude'>, b: Pick<Place, 'latitude' | 'longitude'>) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function isAirport(place: Place): boolean {
  return distanceKm(place, YEG) <= AIRPORT_RADIUS_KM;
}

export async function getTrip(
  from: Place,
  to: Place,
  trafficFactor = DEFAULT_TRAFFIC_FACTOR,
): Promise<Trip> {
  const response = await fetch(buildRouteUrl(from, to));
  if (!response.ok) {
    throw new Error(`Route lookup failed (${response.status})`);
  }
  return parseRoute(await response.json(), trafficFactor);
}
