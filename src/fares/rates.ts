// Fare rules for each service in Edmonton, the first market the app covered and
// the one other Canadian markets are scaled from (see markets.ts).
//
// Taxi rates come from the City of Edmonton Vehicle for Hire Bylaw 17400,
// Schedule A (consolidated April 1, 2025):
// https://webdocs.edmonton.ca/bylaws/17400-Vehicle-for-Hire-Bylaw-C-20250401.pdf
//
// Uber and Lyft do not publish Edmonton rate cards, so their numbers are
// fitted to real quotes. Calibration trips so far:
// - Lyft, 2026-12-13 (Sunday evening, no surge): 1958 121 St SW to River Cree
//   Casino, 20.1 km / 31 min. Standard $19.93, XL $47.93.
// - A rider's real fare on the same trip, 2026-12-18 (Friday 3:40 pm): $29.
// - Uber's published average UberX fare for short Edmonton trips (about
//   4 km / 11 min): about $11.
// The same 20 km trip cost $19.93 on a quiet Sunday evening and $29 on a
// Friday afternoon, so the standard rates aim between them (about $24) and
// the price range covers both. Short trips stay at Uber's $11 average: the
// fixed part dropped and the per-km and per-minute parts rose.
// Add more quotes here and refit when estimates drift. Update `checked`
// whenever a value is confirmed.

export type MeteredTaxiRates = {
  kind: 'metered-taxi';
  /** Charge when the meter starts, covering the first `initialMetres` (or `incrementMetres`). */
  initialCharge: number;
  /** Distance the initial charge covers, when it differs from `incrementMetres`. */
  initialMetres?: number;
  incrementMetres: number;
  /** Charge for each further `incrementMetres` driven. */
  incrementCharge: number;
  /** Charge per hour while stopped or in slow traffic. */
  waitingPerHour: number;
  /** Extra percentage on the metered fare, e.g. 0.1329 for 13.29%. */
  fuelSurcharge: number;
  /** Flat amount added to every trip, e.g. New York's MTA and improvement surcharges. */
  extras?: number;
};

export type RideshareRates = {
  kind: 'rideshare';
  baseFare: number;
  perKm: number;
  perMinute: number;
  /** Flat fee added to every trip, after the minimum fare is applied. */
  bookingFee: number;
  minimumFare: number;
};

export type Service = {
  id: string;
  name: string;
  /** Which app or company provides the ride. */
  provider: 'uber' | 'lyft' | 'taxi';
  seats: number;
  rates: MeteredTaxiRates | RideshareRates;
  /** 'official' means taken from a published source; 'estimated' means a guess to calibrate. */
  confidence: 'official' | 'estimated';
  /** Date (YYYY-MM-DD) the rates were last checked. */
  checked: string;
};

export const EDMONTON_SERVICES: Service[] = [
  {
    id: 'uberx',
    name: 'UberX',
    provider: 'uber',
    seats: 4,
    rates: {
      kind: 'rideshare',
      baseFare: 2.45,
      perKm: 0.638,
      perMinute: 0.136,
      bookingFee: 4.5,
      minimumFare: 5.0,
    },
    confidence: 'estimated',
    checked: '2026-12-18',
  },
  {
    id: 'uberxl',
    name: 'UberXL',
    provider: 'uber',
    seats: 6,
    rates: {
      kind: 'rideshare',
      baseFare: 6.25,
      perKm: 1.38,
      perMinute: 0.31,
      bookingFee: 4.5,
      minimumFare: 10.0,
    },
    confidence: 'estimated',
    checked: '2026-12-13',
  },
  {
    id: 'lyft',
    name: 'Lyft',
    provider: 'lyft',
    seats: 4,
    rates: {
      kind: 'rideshare',
      baseFare: 2.4,
      perKm: 0.62,
      perMinute: 0.132,
      bookingFee: 4.5,
      minimumFare: 5.0,
    },
    confidence: 'estimated',
    checked: '2026-12-18',
  },
  {
    id: 'lyft-xl',
    name: 'Lyft XL',
    provider: 'lyft',
    seats: 6,
    rates: {
      kind: 'rideshare',
      baseFare: 6.0,
      perKm: 1.35,
      perMinute: 0.3,
      bookingFee: 4.5,
      minimumFare: 10.0,
    },
    confidence: 'estimated',
    checked: '2026-12-13',
  },
  {
    id: 'taxi',
    name: 'Taxi (metered)',
    provider: 'taxi',
    seats: 4,
    rates: {
      kind: 'metered-taxi',
      initialCharge: 4.1,
      incrementMetres: 135,
      incrementCharge: 0.25,
      waitingPerHour: 30.0,
      // Temporary surcharge approved by City Council in July 2022. Set to 0
      // if the City confirms it has ended.
      fuelSurcharge: 0.1329,
    },
    confidence: 'official',
    checked: '2026-11-14',
  },
];
