import { Service } from '../fares/rates';
import { Place } from '../places/types';

// Links that open each app with the trip filled in. Both are web links that
// open the app when it is installed and the mobile website when it is not.
// The rider still picks the ride size (e.g. XL) and confirms in the app.

function query(params: Record<string, string | number>): string {
  return Object.entries(params)
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');
}

export function uberLink(from: Place, to: Place): string {
  return `https://m.uber.com/ul/?${query({
    action: 'setPickup',
    'pickup[latitude]': from.latitude,
    'pickup[longitude]': from.longitude,
    'pickup[nickname]': from.name,
    'pickup[formatted_address]': from.address,
    'dropoff[latitude]': to.latitude,
    'dropoff[longitude]': to.longitude,
    // Uber's app only shows the drop-off when it has a nickname or address.
    'dropoff[nickname]': to.name,
    'dropoff[formatted_address]': to.address,
  })}`;
}

export function lyftLink(from: Place, to: Place): string {
  return `https://lyft.com/ride?${query({
    id: 'lyft',
    'pickup[latitude]': from.latitude,
    'pickup[longitude]': from.longitude,
    'destination[latitude]': to.latitude,
    'destination[longitude]': to.longitude,
  })}`;
}

// Taxis have no shared booking link, so search Google Maps for taxi companies,
// which lists each one with a call button. The rider calls and gives the pickup.
export function taxiLink(area = 'Edmonton'): string {
  return `https://www.google.com/maps/search/?${query({ api: 1, query: `taxi ${area}` })}`;
}

export type BookingLink = { url: string; label: string };

/** Where to go to get this ride, and what to call the button. */
export function bookingLink(
  service: Service,
  from: Place,
  to: Place,
  /** City name for the taxi search, e.g. the market's name. */
  area?: string,
): BookingLink {
  switch (service.provider) {
    case 'uber':
      return { url: uberLink(from, to), label: 'Book on Uber' };
    case 'lyft':
      return { url: lyftLink(from, to), label: 'Book on Lyft' };
    case 'taxi':
      return { url: taxiLink(area), label: 'Find a taxi' };
  }
}
