import { EDMONTON_SERVICES, MeteredTaxiRates, RideshareRates, Service } from './rates';

// Every city the app prices, with its currency, time zone, airports, and the
// Uber, Lyft and taxi rates used there.
//
// Where the Uber and Lyft numbers come from
// -----------------------------------------
// Uber and Lyft price trips upfront, so old per-km rate cards are no guide:
// in Edmonton they ran about 50% high, and in US cities they now run low.
// The numbers here are fitted to real prices instead.
//
// United States: one fare shape, scaled per city. On each US city page
// (https://www.uber.com/global/en/cities/<city>/) Uber publishes the average
// UberX price riders paid on popular routes over the past month, with the
// distance and time. Those 223 prices are in calibration.ts. Fitting them
// together, along with Chicago's 2025 rate study (a 3.2 mi, 15 min trip at
// $13.28 with tax) and New York short-trip medians, gives:
//
//   fare = cityScale × ($3.62 + $1.319/mile + $0.475/min)
//   airport trip = fare × 1.19 + the airport's rideshare fee
//
// The shape keeps a rate-card ratio of time to distance (the Chicago Lyft card
// in the same study). Airport trips cost about 19% more than the same distance
// in town, which matches Chicago, where the rate card gives about $40 for
// O'Hare to downtown but riders paid $54 to $63. Across all 223 prices the fit
// is off by 6.5% on average. Cities without published routes use the scale of
// similar nearby markets, and say so with evidence: 'estimated'.
//
// Canada: Edmonton's rates are fitted to real quotes (see rates.ts). Other
// Canadian cities scale Edmonton by how their average UberX prices on Uber's
// published routes compare with Edmonton's (see CA_CITIES). Cities with only
// one published route, or none, are less certain and show wider ranges.
//
// Mexico: no Lyft. Uber's popular-destination averages in pesos set the level.
//
// Lyft against Uber: a 2026 NBER study of identical trips found neither app
// consistently cheaper (median gap $0.47, average absolute gap about 14%), so
// Lyft uses Uber's numbers and the range covers the gap. XL sizes cost about
// 1.7 times a standard ride.
//
// Taxis use each city's regulated meter rates. 'official' means read from the
// regulator's own page; 'estimated' means from secondary sources.

export type Country = 'US' | 'CA' | 'MX';
export type Currency = 'USD' | 'CAD' | 'MXN';

export type Airport = {
  code: string;
  name: string;
  latitude: number;
  longitude: number;
  /** Fee the airport charges Uber and Lyft per trip, passed on to the rider. */
  rideshareFee: number;
  /**
   * How much more an Uber or Lyft trip to or from this airport costs than the
   * same trip in town, when it differs from AIRPORT_PREMIUM.
   */
  premium?: number;
  /** The same for XL-size rides, which cost relatively less extra at airports. */
  xlPremium?: number;
};

export type Market = {
  id: string;
  name: string;
  country: Country;
  currency: Currency;
  timeZone: string;
  latitude: number;
  longitude: number;
  /** Pickups within this distance of the centre belong to this market. */
  radiusKm: number;
  airports: Airport[];
  services: Service[];
  /**
   * How well real prices back the Uber and Lyft numbers:
   * 'quotes' = fitted to real quotes, 'published-averages' = fitted to Uber's
   * published average prices for this city, 'estimated' = borrowed from
   * similar markets. Ranges widen as evidence gets thinner.
   */
  evidence: 'quotes' | 'published-averages' | 'estimated';
  /** Words for the footnote, e.g. "City of Edmonton meter rates". */
  taxiSource: string;
  /** True when this is a stand-in for an area with no market of its own. */
  fallback?: boolean;
  /**
   * How much slower real trips run than the routing service predicts, on top
   * of the usual traffic allowance. 1 unless measured.
   */
  trafficScale?: number;
};

/** How much more an airport pickup or drop-off costs than the same trip in town. */
export const AIRPORT_PREMIUM = 1.19;

const XL_FACTOR = 1.7;
const KM_PER_MILE = 1.609344;
const US_CHECKED = '2026-12-14';

// The fitted US fare shape at a city scale of 1. Half of the fixed part is the
// base fare and half the booking fee, which is added after the minimum.
const US_SHAPE = { fixed: 3.62, perMile: 1.319, perMinute: 0.475, minimum: 5.0 };

const round = (value: number, places = 2) => Math.round(value * 10 ** places) / 10 ** places;

function scaleRates(rates: RideshareRates, factor: number): RideshareRates {
  return {
    kind: 'rideshare',
    baseFare: round(rates.baseFare * factor),
    perKm: round(rates.perKm * factor, 3),
    perMinute: round(rates.perMinute * factor, 3),
    bookingFee: round(rates.bookingFee * factor),
    minimumFare: round(rates.minimumFare * factor),
  };
}

function xl(rates: RideshareRates): RideshareRates {
  // Booking fees are the same for every ride size; everything else scales.
  return { ...scaleRates(rates, XL_FACTOR), bookingFee: rates.bookingFee };
}

function rideshareServices(
  standard: RideshareRates,
  checked: string,
  { lyft = true }: { lyft?: boolean } = {},
): Service[] {
  const services: Service[] = [
    { id: 'uberx', name: 'UberX', provider: 'uber', seats: 4, rates: standard, confidence: 'estimated', checked },
    { id: 'uberxl', name: 'UberXL', provider: 'uber', seats: 6, rates: xl(standard), confidence: 'estimated', checked },
  ];
  if (lyft) {
    services.push(
      { id: 'lyft', name: 'Lyft', provider: 'lyft', seats: 4, rates: standard, confidence: 'estimated', checked },
      { id: 'lyft-xl', name: 'Lyft XL', provider: 'lyft', seats: 6, rates: xl(standard), confidence: 'estimated', checked },
    );
  }
  return services;
}

/** UberX rates for a US city at the given scale (1 = the national fit). */
export function usRideshareRates(scale: number): RideshareRates {
  return {
    kind: 'rideshare',
    baseFare: round((US_SHAPE.fixed / 2) * scale),
    perKm: round((US_SHAPE.perMile / KM_PER_MILE) * scale, 3),
    perMinute: round(US_SHAPE.perMinute * scale, 3),
    bookingFee: round((US_SHAPE.fixed / 2) * scale),
    minimumFare: round(US_SHAPE.minimum * scale),
  };
}

// Mexican UberX at a scale of 1, in pesos, set so a typical 6 km, 18 minute
// city trip costs about MX$98. Scaled per city from Uber's destination averages.
const MX_UBERX: RideshareRates = {
  kind: 'rideshare',
  baseFare: 8,
  perKm: 6.5,
  perMinute: 2.6,
  bookingFee: 4,
  minimumFare: 40,
};

type TaxiInput = {
  /** Charge when the meter starts. */
  flag: number;
  /** Price per mile (US) or per km (Canada and Mexico). */
  perDistance: number;
  waitingPerHour: number;
  /** Distance the flag covers, in metres. Defaults to one step. */
  flagMetres?: number;
  /** Meter step, in metres. Defaults to 1/10 mile in the US and 100 m elsewhere. */
  stepMetres?: number;
  extras?: number;
  fuelSurcharge?: number;
  confidence: 'official' | 'estimated';
  checked: string;
};

function taxi(country: Country, input: TaxiInput): Service {
  const metresPerUnit = country === 'US' ? KM_PER_MILE * 1000 : 1000;
  const stepMetres = input.stepMetres ?? (country === 'US' ? metresPerUnit / 10 : 100);
  const rates: MeteredTaxiRates = {
    kind: 'metered-taxi',
    initialCharge: input.flag,
    initialMetres: input.flagMetres ?? stepMetres,
    incrementMetres: round(stepMetres, 3),
    incrementCharge: round((input.perDistance * stepMetres) / metresPerUnit, 4),
    waitingPerHour: input.waitingPerHour,
    fuelSurcharge: input.fuelSurcharge ?? 0,
    extras: input.extras,
  };
  return {
    id: 'taxi',
    name: 'Taxi (metered)',
    provider: 'taxi',
    seats: 4,
    rates,
    confidence: input.confidence,
    checked: input.checked,
  };
}

// A typical US big-city meter, for cities whose tariff we haven't confirmed.
const US_TYPICAL_TAXI: TaxiInput = {
  flag: 3.25,
  perDistance: 2.75,
  waitingPerHour: 30,
  confidence: 'estimated',
  checked: US_CHECKED,
};

const airport = (
  code: string,
  name: string,
  latitude: number,
  longitude: number,
  rideshareFee: number,
  premium?: number,
  xlPremium?: number,
): Airport => ({
  code,
  name,
  latitude,
  longitude,
  rideshareFee,
  ...(premium ? { premium } : {}),
  ...(xlPremium ? { xlPremium } : {}),
});

type UsCity = {
  id: string;
  name: string;
  timeZone: string;
  at: [number, number];
  radiusKm: number;
  airports: Airport[];
  /** City scale from the fit in calibration.ts, or borrowed when estimated. */
  scale: number;
  evidence: Market['evidence'];
  taxi?: Partial<TaxiInput>;
  taxiSource?: string;
  trafficScale?: number;
};

// Where real trips take much longer than the free routing service predicts.
// Uber's published average times against OSRM's for the same airport trips
// (2026-12-14): JFK to Midtown 55 vs 31.7 min, LGA to Midtown East 36 vs
// 16.9, Logan to Back Bay 20 vs 12.2, SFO to Union Square 31 vs 21.2, LAX to
// downtown 36 vs 27.0. Divided by the usual 1.15 allowance, that gives these.
// Elsewhere (SEA, ATL, AUS, HOU, DEN, YVR, YYZ, YUL, YEG...) OSRM matched.
const TRAFFIC_SCALE: Record<string, number> = {
  'new-york': 1.6,
  boston: 1.4,
  'san-francisco': 1.25,
  'los-angeles': 1.15,
};

const ET = 'America/New_York';
const CT = 'America/Chicago';
const MT = 'America/Denver';
const PT = 'America/Los_Angeles';

// Airport fees: Uber's city pages where they list them, otherwise the 2026
// airport fee survey at getridewise.com/blog/lax-12-dollar-rideshare-fee-airport-surcharges-2026.
// Scales marked 'published-averages' come from the fit; the rest are borrowed.
const US_CITIES: UsCity[] = [
  {
    id: 'new-york', name: 'New York', timeZone: ET, at: [40.7128, -74.006], radiusKm: 45, scale: 1.489,
    evidence: 'published-averages',
    airports: [
      airport('JFK', 'JFK Airport', 40.6413, -73.7781, 3.5),
      airport('LGA', 'LaGuardia Airport', 40.7769, -73.874, 3.5),
      airport('EWR', 'Newark Airport', 40.6895, -74.1745, 3.5),
    ],
    // NYC TLC: $3 flag, 70¢ per 1/5 mile or per minute stopped, plus the
    // $1 improvement, 50¢ MTA and 75¢ congestion-relief surcharges.
    taxi: { flag: 3, perDistance: 3.5, waitingPerHour: 42, stepMetres: 321.869, extras: 2.25, confidence: 'official' },
    taxiSource: 'NYC TLC meter rates',
  },
  {
    id: 'los-angeles', name: 'Los Angeles', timeZone: PT, at: [34.0522, -118.2437], radiusKm: 60, scale: 1.241,
    evidence: 'published-averages',
    airports: [
      airport('LAX', 'LAX', 33.9416, -118.4085, 4),
      airport('BUR', 'Burbank Airport', 34.2007, -118.3587, 3),
      airport('LGB', 'Long Beach Airport', 33.8177, -118.1516, 3),
      airport('SNA', 'John Wayne Airport', 33.6762, -117.8675, 2.25),
    ],
    taxi: { flag: 3.1, perDistance: 2.97, waitingPerHour: 32.1, stepMetres: 178.816 },
    taxiSource: 'LADOT meter rates',
  },
  {
    id: 'chicago', name: 'Chicago', timeZone: CT, at: [41.8781, -87.6298], radiusKm: 50, scale: 0.904,
    evidence: 'published-averages',
    airports: [
      airport('ORD', "O'Hare Airport", 41.9786, -87.9048, 5),
      airport('MDW', 'Midway Airport', 41.7868, -87.7522, 5),
    ],
    taxi: { flag: 3.25, perDistance: 2.79, waitingPerHour: 24.6, stepMetres: 178.816 },
    taxiSource: 'Chicago meter rates',
  },
  {
    id: 'houston', name: 'Houston', timeZone: CT, at: [29.7604, -95.3698], radiusKm: 55, scale: 0.829,
    evidence: 'published-averages',
    airports: [
      airport('IAH', 'Bush Airport', 29.9902, -95.3368, 3.25),
      airport('HOU', 'Hobby Airport', 29.6454, -95.2789, 3.25),
    ],
    taxi: { flag: 3.72, perDistance: 2.97, waitingPerHour: 24, stepMetres: 146.304 },
  },
  {
    id: 'dallas', name: 'Dallas–Fort Worth', timeZone: CT, at: [32.7767, -96.797], radiusKm: 65, scale: 0.9,
    evidence: 'estimated',
    airports: [
      // Uber's Dallas page: $2 DFW entrance fee plus $2 airport surcharge; $2.50 at Love Field.
      airport('DFW', 'DFW Airport', 32.8998, -97.0403, 4),
      airport('DAL', 'Love Field', 32.8471, -96.8518, 2.5),
    ],
    taxi: { flag: 3, perDistance: 2.8, waitingPerHour: 24 },
  },
  {
    id: 'san-antonio', name: 'San Antonio', timeZone: CT, at: [29.4241, -98.4936], radiusKm: 45, scale: 1.06,
    evidence: 'published-averages',
    airports: [airport('SAT', 'San Antonio Airport', 29.5337, -98.4698, 2.75)],
  },
  {
    id: 'austin', name: 'Austin', timeZone: CT, at: [30.2672, -97.7431], radiusKm: 45, scale: 1.233,
    evidence: 'published-averages',
    airports: [airport('AUS', 'Austin Airport', 30.1975, -97.6664, 2.75)],
  },
  {
    id: 'phoenix', name: 'Phoenix', timeZone: 'America/Phoenix', at: [33.4484, -112.074], radiusKm: 55, scale: 0.799,
    evidence: 'published-averages',
    airports: [airport('PHX', 'Sky Harbor Airport', 33.4352, -112.0101, 5.15)],
    taxi: { flag: 2.75, perDistance: 2.2, waitingPerHour: 36 },
  },
  {
    id: 'philadelphia', name: 'Philadelphia', timeZone: ET, at: [39.9526, -75.1652], radiusKm: 40, scale: 1.167,
    evidence: 'published-averages',
    airports: [airport('PHL', 'Philadelphia Airport', 39.8744, -75.2424, 3.5)],
    taxi: { flag: 2.7, perDistance: 3, waitingPerHour: 28.8, extras: 1.3 },
  },
  {
    id: 'san-diego', name: 'San Diego', timeZone: PT, at: [32.7157, -117.1611], radiusKm: 40, scale: 1.085,
    evidence: 'published-averages',
    airports: [airport('SAN', 'San Diego Airport', 32.7338, -117.1933, 3.3)],
    taxi: { flag: 2.8, perDistance: 3, waitingPerHour: 24 },
  },
  {
    id: 'san-francisco', name: 'San Francisco Bay Area', timeZone: PT, at: [37.7749, -122.4194], radiusKm: 35, scale: 1.002,
    evidence: 'published-averages',
    airports: [
      airport('SFO', 'SFO', 37.6213, -122.379, 5.5),
      airport('OAK', 'Oakland Airport', 37.7126, -122.2197, 3.85),
    ],
    taxi: { flag: 4.15, perDistance: 3.25, waitingPerHour: 39, flagMetres: 321.869, stepMetres: 321.869 },
    taxiSource: 'San Francisco meter rates',
  },
  {
    id: 'san-jose', name: 'San Jose', timeZone: PT, at: [37.3382, -121.8863], radiusKm: 30, scale: 1.1,
    evidence: 'estimated',
    airports: [airport('SJC', 'San Jose Airport', 37.3639, -121.9289, 3.5)],
    taxi: { flag: 3.5, perDistance: 3, waitingPerHour: 30 },
  },
  {
    id: 'seattle', name: 'Seattle', timeZone: PT, at: [47.6062, -122.3321], radiusKm: 50, scale: 1.451,
    evidence: 'published-averages',
    airports: [airport('SEA', 'Sea-Tac Airport', 47.4502, -122.3088, 8.5)],
    taxi: { flag: 2.6, perDistance: 2.7, waitingPerHour: 30, stepMetres: 178.816 },
  },
  {
    id: 'portland', name: 'Portland', timeZone: PT, at: [45.5152, -122.6784], radiusKm: 40, scale: 1.2,
    evidence: 'published-averages',
    airports: [airport('PDX', 'Portland Airport', 45.5898, -122.5951, 3)],
    taxi: { flag: 3.8, perDistance: 3.5, waitingPerHour: 45 },
  },
  {
    id: 'denver', name: 'Denver', timeZone: MT, at: [39.7392, -104.9903], radiusKm: 45, scale: 0.788,
    evidence: 'published-averages',
    airports: [airport('DEN', 'Denver Airport', 39.8561, -104.6737, 3.75)],
    taxi: { flag: 3.5, perDistance: 2.8, waitingPerHour: 24 },
  },
  {
    id: 'boston', name: 'Boston', timeZone: ET, at: [42.3601, -71.0589], radiusKm: 40, scale: 1.402,
    evidence: 'published-averages',
    airports: [airport('BOS', 'Logan Airport', 42.3656, -71.0096, 5.5)],
    taxi: { flag: 3.8, perDistance: 3.2, waitingPerHour: 32, stepMetres: 201.168 },
    taxiSource: 'Boston Police Hackney meter rates',
  },
  {
    id: 'washington', name: 'Washington, DC', timeZone: ET, at: [38.9072, -77.0369], radiusKm: 45, scale: 1.08,
    evidence: 'published-averages',
    airports: [
      airport('DCA', 'Reagan Airport', 38.8512, -77.0402, 4),
      airport('IAD', 'Dulles Airport', 38.9531, -77.4565, 4),
    ],
    taxi: { flag: 4, perDistance: 2.56, waitingPerHour: 25, stepMetres: 201.168, extras: 0.5 },
  },
  {
    id: 'baltimore', name: 'Baltimore', timeZone: ET, at: [39.2904, -76.6122], radiusKm: 35, scale: 0.943,
    evidence: 'published-averages',
    airports: [airport('BWI', 'BWI Airport', 39.1774, -76.6684, 3.5)],
    taxi: { flag: 2.9, perDistance: 2.5, waitingPerHour: 24 },
  },
  {
    id: 'atlanta', name: 'Atlanta', timeZone: ET, at: [33.749, -84.388], radiusKm: 50, scale: 0.918,
    evidence: 'published-averages',
    airports: [airport('ATL', 'Atlanta Airport', 33.6407, -84.4277, 3.85)],
    taxi: { flag: 3.5, perDistance: 2.4, waitingPerHour: 24, stepMetres: 201.168 },
  },
  {
    id: 'miami', name: 'Miami', timeZone: ET, at: [25.7617, -80.1918], radiusKm: 30, scale: 1.007,
    evidence: 'published-averages',
    airports: [airport('MIA', 'Miami Airport', 25.7959, -80.287, 3.5)],
    taxi: { flag: 2.95, perDistance: 3.3, waitingPerHour: 24 },
  },
  {
    id: 'fort-lauderdale', name: 'Fort Lauderdale', timeZone: ET, at: [26.1224, -80.1373], radiusKm: 30, scale: 1.007,
    evidence: 'estimated',
    airports: [airport('FLL', 'Fort Lauderdale Airport', 26.0742, -80.1506, 3)],
    taxi: { flag: 2.5, perDistance: 2.4, waitingPerHour: 24 },
  },
  {
    id: 'orlando', name: 'Orlando', timeZone: ET, at: [28.5383, -81.3792], radiusKm: 45, scale: 0.95,
    evidence: 'estimated',
    airports: [airport('MCO', 'Orlando Airport', 28.4312, -81.3081, 7)],
    taxi: { flag: 2.4, perDistance: 2.4, waitingPerHour: 24 },
  },
  {
    id: 'tampa', name: 'Tampa', timeZone: ET, at: [27.9506, -82.4572], radiusKm: 45, scale: 1.049,
    evidence: 'published-averages',
    airports: [airport('TPA', 'Tampa Airport', 27.9755, -82.5332, 2.5)],
    taxi: { flag: 2.5, perDistance: 2.4, waitingPerHour: 24 },
  },
  {
    id: 'jacksonville', name: 'Jacksonville', timeZone: ET, at: [30.3322, -81.6557], radiusKm: 45, scale: 0.683,
    evidence: 'published-averages',
    airports: [airport('JAX', 'Jacksonville Airport', 30.4941, -81.6879, 3)],
  },
  {
    id: 'charlotte', name: 'Charlotte', timeZone: ET, at: [35.2271, -80.8431], radiusKm: 45, scale: 0.95,
    evidence: 'published-averages',
    airports: [airport('CLT', 'Charlotte Airport', 35.2144, -80.9473, 3)],
    taxi: { flag: 2.5, perDistance: 2.5, waitingPerHour: 24 },
  },
  {
    id: 'raleigh', name: 'Raleigh–Durham', timeZone: ET, at: [35.7796, -78.6382], radiusKm: 45, scale: 0.85,
    evidence: 'estimated',
    airports: [airport('RDU', 'RDU Airport', 35.8801, -78.788, 2.5)],
  },
  {
    id: 'richmond', name: 'Richmond', timeZone: ET, at: [37.5407, -77.436], radiusKm: 40, scale: 0.822,
    evidence: 'published-averages',
    airports: [airport('RIC', 'Richmond Airport', 37.5052, -77.3197, 2.5)],
  },
  {
    id: 'nashville', name: 'Nashville', timeZone: CT, at: [36.1627, -86.7816], radiusKm: 45, scale: 1.0,
    evidence: 'estimated',
    airports: [airport('BNA', 'Nashville Airport', 36.1263, -86.6774, 7)],
  },
  {
    id: 'memphis', name: 'Memphis', timeZone: CT, at: [35.1495, -90.049], radiusKm: 40, scale: 0.898,
    evidence: 'published-averages',
    airports: [airport('MEM', 'Memphis Airport', 35.0421, -89.9792, 2.5)],
  },
  {
    id: 'louisville', name: 'Louisville', timeZone: 'America/Kentucky/Louisville', at: [38.2527, -85.7585], radiusKm: 40,
    scale: 1.066, evidence: 'published-averages',
    airports: [airport('SDF', 'Louisville Airport', 38.1744, -85.736, 2.5)],
  },
  {
    id: 'new-orleans', name: 'New Orleans', timeZone: CT, at: [29.9511, -90.0715], radiusKm: 40, scale: 1.03,
    evidence: 'published-averages',
    airports: [airport('MSY', 'New Orleans Airport', 29.9934, -90.258, 4)],
    taxi: { flag: 3.5, perDistance: 2.4, waitingPerHour: 24, stepMetres: 201.168 },
  },
  {
    id: 'baton-rouge', name: 'Baton Rouge', timeZone: CT, at: [30.4515, -91.1871], radiusKm: 35, scale: 1.1,
    evidence: 'estimated',
    airports: [airport('BTR', 'Baton Rouge Airport', 30.5332, -91.1496, 2.5)],
  },
  {
    id: 'birmingham', name: 'Birmingham', timeZone: CT, at: [33.5186, -86.8104], radiusKm: 40, scale: 0.9,
    evidence: 'estimated',
    airports: [airport('BHM', 'Birmingham Airport', 33.5629, -86.7535, 2.5)],
  },
  {
    id: 'las-vegas', name: 'Las Vegas', timeZone: PT, at: [36.1699, -115.1398], radiusKm: 40, scale: 1.303,
    evidence: 'published-averages',
    airports: [airport('LAS', 'Harry Reid Airport', 36.084, -115.1537, 4.5)],
    // Nevada Taxicab Authority: $5.50 flag, $3.34/mi plus 19¢/mi fuel surcharge.
    taxi: { flag: 5.5, perDistance: 3.53, waitingPerHour: 32.4 },
  },
  {
    id: 'reno', name: 'Reno', timeZone: PT, at: [39.5296, -119.8138], radiusKm: 35, scale: 1.15,
    evidence: 'estimated',
    airports: [airport('RNO', 'Reno Airport', 39.4991, -119.7681, 3)],
  },
  {
    id: 'salt-lake-city', name: 'Salt Lake City', timeZone: MT, at: [40.7608, -111.891], radiusKm: 45, scale: 0.894,
    evidence: 'published-averages',
    airports: [airport('SLC', 'Salt Lake City Airport', 40.7899, -111.9791, 3)],
  },
  {
    id: 'boise', name: 'Boise', timeZone: 'America/Boise', at: [43.615, -116.2023], radiusKm: 40, scale: 0.95,
    evidence: 'estimated',
    airports: [airport('BOI', 'Boise Airport', 43.5644, -116.2228, 2.5)],
  },
  {
    id: 'albuquerque', name: 'Albuquerque', timeZone: MT, at: [35.0844, -106.6504], radiusKm: 40, scale: 0.657,
    evidence: 'published-averages',
    airports: [airport('ABQ', 'Albuquerque Airport', 35.0402, -106.609, 2.5)],
  },
  {
    id: 'el-paso', name: 'El Paso', timeZone: MT, at: [31.7619, -106.485], radiusKm: 35, scale: 0.8,
    evidence: 'estimated',
    airports: [airport('ELP', 'El Paso Airport', 31.8072, -106.3776, 2.5)],
  },
  {
    id: 'tucson', name: 'Tucson', timeZone: 'America/Phoenix', at: [32.2226, -110.9747], radiusKm: 40, scale: 0.8,
    evidence: 'estimated',
    airports: [airport('TUS', 'Tucson Airport', 32.1161, -110.941, 2.5)],
  },
  {
    id: 'minneapolis', name: 'Minneapolis–St. Paul', timeZone: CT, at: [44.9778, -93.265], radiusKm: 45, scale: 0.925,
    evidence: 'published-averages',
    airports: [airport('MSP', 'MSP Airport', 44.8848, -93.2223, 6)],
  },
  {
    id: 'detroit', name: 'Detroit', timeZone: 'America/Detroit', at: [42.3314, -83.0458], radiusKm: 45, scale: 1.0,
    evidence: 'published-averages',
    airports: [airport('DTW', 'Detroit Metro Airport', 42.2162, -83.3554, 3)],
  },
  {
    id: 'cleveland', name: 'Cleveland', timeZone: ET, at: [41.4993, -81.6944], radiusKm: 40, scale: 0.904,
    evidence: 'published-averages',
    airports: [airport('CLE', 'Cleveland Airport', 41.4058, -81.8539, 4)],
  },
  {
    id: 'columbus', name: 'Columbus', timeZone: ET, at: [39.9612, -82.9988], radiusKm: 40, scale: 1.17,
    evidence: 'published-averages',
    airports: [airport('CMH', 'Columbus Airport', 39.998, -82.8919, 3)],
  },
  {
    id: 'cincinnati', name: 'Cincinnati', timeZone: ET, at: [39.1031, -84.512], radiusKm: 40, scale: 0.95,
    evidence: 'estimated',
    airports: [airport('CVG', 'Cincinnati Airport', 39.0489, -84.6678, 2.5)],
  },
  {
    id: 'indianapolis', name: 'Indianapolis', timeZone: 'America/Indiana/Indianapolis', at: [39.7684, -86.1581],
    radiusKm: 40, scale: 0.795, evidence: 'published-averages',
    airports: [airport('IND', 'Indianapolis Airport', 39.7173, -86.2944, 2.5)],
  },
  {
    id: 'pittsburgh', name: 'Pittsburgh', timeZone: ET, at: [40.4406, -79.9959], radiusKm: 40, scale: 1.053,
    evidence: 'published-averages',
    airports: [airport('PIT', 'Pittsburgh Airport', 40.4919, -80.2329, 2.5)],
  },
  {
    id: 'buffalo', name: 'Buffalo', timeZone: ET, at: [42.8864, -78.8784], radiusKm: 40, scale: 1.0,
    evidence: 'estimated',
    airports: [airport('BUF', 'Buffalo Airport', 42.9405, -78.7322, 2.5)],
  },
  {
    id: 'hartford', name: 'Hartford', timeZone: ET, at: [41.7658, -72.6734], radiusKm: 40, scale: 1.0,
    evidence: 'estimated',
    airports: [airport('BDL', 'Bradley Airport', 41.9389, -72.6832, 3)],
  },
  {
    id: 'providence', name: 'Providence', timeZone: ET, at: [41.824, -71.4128], radiusKm: 30, scale: 1.05,
    evidence: 'estimated',
    airports: [airport('PVD', 'Providence Airport', 41.724, -71.4282, 3)],
  },
  {
    id: 'st-louis', name: 'St. Louis', timeZone: CT, at: [38.627, -90.1994], radiusKm: 45, scale: 1.064,
    evidence: 'published-averages',
    airports: [airport('STL', 'St. Louis Airport', 38.7499, -90.3748, 3)],
  },
  {
    id: 'kansas-city', name: 'Kansas City', timeZone: CT, at: [39.0997, -94.5786], radiusKm: 45, scale: 1.069,
    evidence: 'published-averages',
    airports: [airport('MCI', 'Kansas City Airport', 39.2976, -94.7139, 3)],
  },
  {
    id: 'milwaukee', name: 'Milwaukee', timeZone: CT, at: [43.0389, -87.9065], radiusKm: 40, scale: 0.991,
    evidence: 'published-averages',
    airports: [airport('MKE', 'Milwaukee Airport', 42.9476, -87.8966, 2.5)],
  },
  {
    id: 'omaha', name: 'Omaha', timeZone: CT, at: [41.2565, -95.9345], radiusKm: 40, scale: 0.85,
    evidence: 'estimated',
    airports: [airport('OMA', 'Omaha Airport', 41.3032, -95.8941, 2.5)],
  },
  {
    id: 'oklahoma-city', name: 'Oklahoma City', timeZone: CT, at: [35.4676, -97.5164], radiusKm: 45, scale: 0.85,
    evidence: 'estimated',
    airports: [airport('OKC', 'Oklahoma City Airport', 35.3931, -97.6007, 2.5)],
  },
  {
    id: 'tulsa', name: 'Tulsa', timeZone: CT, at: [36.154, -95.9928], radiusKm: 40, scale: 0.85,
    evidence: 'estimated',
    airports: [airport('TUL', 'Tulsa Airport', 36.1984, -95.8881, 2.5)],
  },
  {
    id: 'sacramento', name: 'Sacramento', timeZone: PT, at: [38.5816, -121.4944], radiusKm: 40, scale: 0.886,
    evidence: 'published-averages',
    airports: [airport('SMF', 'Sacramento Airport', 38.6951, -121.5908, 3)],
  },
  {
    id: 'fresno', name: 'Fresno', timeZone: PT, at: [36.7378, -119.7871], radiusKm: 35, scale: 0.95,
    evidence: 'estimated',
    airports: [airport('FAT', 'Fresno Airport', 36.7762, -119.7181, 2.5)],
  },
  {
    id: 'spokane', name: 'Spokane', timeZone: PT, at: [47.6588, -117.426], radiusKm: 35, scale: 0.95,
    evidence: 'estimated',
    airports: [airport('GEG', 'Spokane Airport', 47.6199, -117.5338, 2.5)],
  },
  {
    id: 'honolulu', name: 'Honolulu', timeZone: 'Pacific/Honolulu', at: [21.3069, -157.8583], radiusKm: 40, scale: 0.872,
    evidence: 'published-averages',
    airports: [airport('HNL', 'Honolulu Airport', 21.3245, -157.9251, 4)],
    taxi: { flag: 3.5, perDistance: 3.6, waitingPerHour: 30, stepMetres: 201.168 },
  },
  {
    id: 'anchorage', name: 'Anchorage', timeZone: 'America/Anchorage', at: [61.2181, -149.9003], radiusKm: 40, scale: 1.2,
    evidence: 'estimated',
    airports: [airport('ANC', 'Anchorage Airport', 61.1743, -149.9962, 3)],
  },
];

function usMarket(city: UsCity): Market {
  return {
    id: city.id,
    name: city.name,
    country: 'US',
    currency: 'USD',
    timeZone: city.timeZone,
    latitude: city.at[0],
    longitude: city.at[1],
    radiusKm: city.radiusKm,
    airports: city.airports,
    services: [
      ...rideshareServices(usRideshareRates(city.scale), US_CHECKED),
      taxi('US', { ...US_TYPICAL_TAXI, ...city.taxi }),
    ],
    evidence: city.evidence,
    ...(TRAFFIC_SCALE[city.id] ? { trafficScale: TRAFFIC_SCALE[city.id] } : {}),
    taxiSource: city.taxi?.flag
      ? (city.taxiSource ?? `${city.name} meter rates`)
      : 'typical US meter rates',
  };
}

type CaCity = {
  id: string;
  name: string;
  timeZone: string;
  at: [number, number];
  radiusKm: number;
  airports: Airport[];
  /** UberX and Lyft price level against Edmonton's fitted rates. */
  scale: number;
  /** How XL sizes compare with Edmonton's, on top of `scale`. 1 unless measured. */
  xlScale?: number;
  evidence: Market['evidence'];
  /** False where Lyft doesn't operate. */
  lyft?: boolean;
  taxi: Omit<TaxiInput, 'checked'> & { checked?: string };
  taxiSource: string;
};

// Canadian scales against Edmonton, fitted to real prices
// -------------------------------------------------------
// Uber publishes, on a route page for each city and its neighbours
// (uber.com/global/en/r/routes/<city>-to-<suburb>/), the average UberX and
// UberXL prices riders paid over the past month, with the distance and time.
// The 30 in-town routes in calibration.ts (UBER_CA_ROUTES), read 2026-12-20,
// cover 19 cities. Each city's scale is its price against Edmonton's fitted
// rates for the same distance and time, divided by Edmonton's own (the two
// Edmonton routes run 1.20 times its quote-fitted rates, because they average
// every hour of the day). So every city sits at the same "typical" level
// Edmonton's real quotes set:
//   Toronto 1.155 (3 routes)   Vancouver 1.20 (3)   Calgary 1.23 (3)
//   Montréal 1.06 (2)          Kitchener-Waterloo 1.01 (2)
//   Victoria 1.49 (2)          Windsor 1.06 (2)
// Cities with one route are less certain: where an older estimate from Uber's
// popular-destination averages exists, the two are averaged geometrically
// (Ottawa 1.20 & 1.17 -> 1.18, Québec City 1.24 & 1.63 -> 1.42, Hamilton
// 1.35 & 1.25 -> 1.30, Winnipeg 1.32 & 1.17 -> 1.24); otherwise the route
// alone sets it (London 1.15, Saskatoon 1.55, Regina 1.25, Kelowna 1.56,
// Oshawa 0.97, Niagara 1.19, Barrie 0.94). Those keep 'estimated' and wider
// ranges. Halifax and St. John's have no in-town routes and use Uber's
// popular-destination average (Halifax CA$14.40 against Edmonton's CA$11.80).
//
// UberXL on the same pages varies more between cities than UberX does, so XL
// sizes get their own factor (xlScale): the city's XL-to-X ratio against
// Edmonton's, halved (geometrically) toward 1 for one-route cities.
//
// Lyft operates in every city here except Victoria, Kelowna, Barrie and
// St. John's (Lyft's own launch posts: Toronto and Hamilton 2017, Metro
// Vancouver 2020, Calgary and Edmonton 2022, Québec, Southwest Ontario
// including Kitchener-Waterloo, London, Niagara and Windsor 2023, Winnipeg
// 2024, Halifax, Regina and Saskatoon 2025).
//
// Canadian airport trips cost far more than the same distance in town. Each
// airport's premium is fitted to Uber's average from the airport into its city
// (UBER_CA_AIRPORT_ROUTES in calibration.ts), after the airport fee:
//   YVR 1.60  YYZ 1.39  YYC 1.32  YEG 1.39  YUL 1.65  YOW 1.15  YWG 1.01  YHZ 1.39
// XL rides cost relatively less extra; their premiums come from the UberXL
// averages on the same pages. Other Canadian airports use the medians.
export const CA_AIRPORT_PREMIUM = 1.39;
export const CA_AIRPORT_XL_PREMIUM = 1.17;
const CHECKED_CA = '2026-12-20';
const MB = 'America/Winnipeg';
const ONTARIO_TAXI = { flag: 4.0, perDistance: 1.85, waitingPerHour: 30, confidence: 'estimated' } as const;
const CA_CITIES: CaCity[] = [
  {
    id: 'calgary', name: 'Calgary', timeZone: 'America/Edmonton', at: [51.0447, -114.0719], radiusKm: 45, scale: 1.23,
    xlScale: 0.97, evidence: 'published-averages',
    airports: [airport('YYC', 'Calgary Airport', 51.1215, -114.0076, 4, 1.32, 1.18)],
    // City of Calgary maximum: $4.50 for the first 120 m, then 23¢ per 120 m.
    taxi: { flag: 4.5, perDistance: 1.9167, stepMetres: 120, waitingPerHour: 41.4, confidence: 'official' },
    taxiSource: 'City of Calgary maximum meter rates',
  },
  {
    id: 'toronto', name: 'Toronto', timeZone: 'America/Toronto', at: [43.6532, -79.3832], radiusKm: 45, scale: 1.155,
    xlScale: 1.22, evidence: 'published-averages',
    airports: [
      airport('YYZ', 'Pearson Airport', 43.6777, -79.6248, 4, 1.39, 0.98),
      airport('YTZ', 'Billy Bishop Airport', 43.6275, -79.3962, 2),
    ],
    // City of Toronto: meters start at $4.25, then 25¢ per 143 m.
    taxi: { flag: 4.25, perDistance: 1.7483, stepMetres: 143, waitingPerHour: 31.03, confidence: 'estimated' },
    taxiSource: 'City of Toronto meter rates',
  },
  {
    id: 'oshawa', name: 'Oshawa–Whitby', timeZone: 'America/Toronto', at: [43.8971, -78.8658], radiusKm: 20, scale: 0.97,
    xlScale: 1.03, evidence: 'estimated',
    airports: [airport('YOO', 'Oshawa Airport', 43.9228, -78.895, 0)],
    taxi: ONTARIO_TAXI,
    taxiSource: 'typical Ontario meter rates',
  },
  {
    id: 'barrie', name: 'Barrie', timeZone: 'America/Toronto', at: [44.3894, -79.6903], radiusKm: 25, scale: 0.94,
    xlScale: 1.03, evidence: 'estimated', lyft: false,
    airports: [airport('YLS', 'Lake Simcoe Airport', 44.4853, -79.5556, 0)],
    taxi: ONTARIO_TAXI,
    taxiSource: 'typical Ontario meter rates',
  },
  {
    id: 'hamilton', name: 'Hamilton', timeZone: 'America/Toronto', at: [43.2557, -79.8711], radiusKm: 25, scale: 1.3,
    evidence: 'estimated',
    airports: [airport('YHM', 'Hamilton Airport', 43.1736, -79.935, 3)],
    taxi: ONTARIO_TAXI,
    taxiSource: 'typical Ontario meter rates',
  },
  {
    id: 'niagara', name: 'St. Catharines–Niagara', timeZone: 'America/Toronto', at: [43.1594, -79.2469], radiusKm: 25,
    scale: 1.19, xlScale: 0.96, evidence: 'estimated',
    airports: [airport('YCM', 'Niagara District Airport', 43.1917, -79.1717, 0)],
    taxi: ONTARIO_TAXI,
    taxiSource: 'typical Ontario meter rates',
  },
  {
    id: 'kitchener-waterloo', name: 'Kitchener–Waterloo', timeZone: 'America/Toronto', at: [43.4516, -80.4925], radiusKm: 25,
    scale: 1.01, xlScale: 1.05, evidence: 'published-averages',
    airports: [airport('YKF', 'Waterloo Airport', 43.4608, -80.3786, 3)],
    taxi: { ...ONTARIO_TAXI, perDistance: 1.9 },
    taxiSource: 'typical Ontario meter rates',
  },
  {
    id: 'london-on', name: 'London, Ontario', timeZone: 'America/Toronto', at: [42.9849, -81.2453], radiusKm: 25, scale: 1.15,
    xlScale: 1.045, evidence: 'estimated',
    airports: [airport('YXU', 'London Airport', 43.0356, -81.1539, 3)],
    taxi: ONTARIO_TAXI,
    taxiSource: 'typical Ontario meter rates',
  },
  {
    id: 'windsor', name: 'Windsor', timeZone: 'America/Toronto', at: [42.3149, -83.0364], radiusKm: 25, scale: 1.06,
    xlScale: 1.31, evidence: 'published-averages',
    airports: [airport('YQG', 'Windsor Airport', 42.2756, -82.9556, 3)],
    taxi: ONTARIO_TAXI,
    taxiSource: 'typical Ontario meter rates',
  },
  {
    id: 'ottawa', name: 'Ottawa–Gatineau', timeZone: 'America/Toronto', at: [45.4215, -75.6972], radiusKm: 35, scale: 1.18,
    xlScale: 0.88, evidence: 'estimated',
    airports: [airport('YOW', 'Ottawa Airport', 45.3225, -75.6692, 5, 1.15, 1.21)],
    taxi: { flag: 4.0, perDistance: 1.9, waitingPerHour: 24, confidence: 'estimated' },
    taxiSource: 'Ottawa meter rates',
  },
  {
    id: 'montreal', name: 'Montréal', timeZone: 'America/Toronto', at: [45.5017, -73.5673], radiusKm: 40, scale: 1.06,
    xlScale: 1.07, evidence: 'published-averages',
    airports: [airport('YUL', 'Montréal-Trudeau Airport', 45.4706, -73.7408, 4, 1.65, 1.36)],
    // Commission des transports du Québec, daytime, taxes in (since 2022-09-12).
    taxi: { flag: 4.1, perDistance: 2.05, waitingPerHour: 46.2, confidence: 'official' },
    taxiSource: 'Québec regulated meter rates',
  },
  {
    id: 'quebec-city', name: 'Québec City', timeZone: 'America/Toronto', at: [46.8139, -71.208], radiusKm: 35, scale: 1.42,
    xlScale: 1.07, evidence: 'estimated',
    airports: [airport('YQB', 'Québec City Airport', 46.7911, -71.3933, 3)],
    taxi: { flag: 4.1, perDistance: 2.05, waitingPerHour: 46.2, confidence: 'official' },
    taxiSource: 'Québec regulated meter rates',
  },
  {
    id: 'halifax', name: 'Halifax', timeZone: 'America/Halifax', at: [44.6488, -63.5752], radiusKm: 35, scale: 1.22,
    evidence: 'estimated',
    airports: [airport('YHZ', 'Halifax Airport', 44.8808, -63.5086, 4, 1.39, 1.0)],
    taxi: { flag: 3.8, perDistance: 1.8, waitingPerHour: 29.4, confidence: 'estimated' },
    taxiSource: 'Halifax meter rates',
  },
  {
    id: 'st-johns', name: "St. John's", timeZone: 'America/St_Johns', at: [47.5615, -52.7126], radiusKm: 25, scale: 1.22,
    evidence: 'estimated', lyft: false,
    airports: [airport('YYT', "St. John's Airport", 47.6186, -52.7519, 3)],
    taxi: { flag: 3.8, perDistance: 1.8, waitingPerHour: 29.4, confidence: 'estimated' },
    taxiSource: 'typical Atlantic meter rates',
  },
  {
    id: 'winnipeg', name: 'Winnipeg', timeZone: MB, at: [49.8951, -97.1384], radiusKm: 35, scale: 1.24,
    evidence: 'estimated',
    airports: [airport('YWG', 'Winnipeg Airport', 49.91, -97.2399, 4, 1.01, 0.98)],
    // City of Winnipeg maximum: $3.95, then 19¢ per 100 m or per 20 s waiting.
    taxi: { flag: 3.95, perDistance: 1.9, waitingPerHour: 34.2, confidence: 'official' },
    taxiSource: 'City of Winnipeg maximum meter rates',
  },
  {
    id: 'saskatoon', name: 'Saskatoon', timeZone: 'America/Regina', at: [52.1332, -106.67], radiusKm: 30, scale: 1.55,
    xlScale: 0.85, evidence: 'estimated',
    airports: [airport('YXE', 'Saskatoon Airport', 52.1708, -106.6997, 3)],
    taxi: { flag: 3.85, perDistance: 1.9, waitingPerHour: 30, confidence: 'estimated' },
    taxiSource: 'typical prairie meter rates',
  },
  {
    id: 'regina', name: 'Regina', timeZone: 'America/Regina', at: [50.4452, -104.6189], radiusKm: 30, scale: 1.25,
    xlScale: 0.92, evidence: 'estimated',
    airports: [airport('YQR', 'Regina Airport', 50.4319, -104.6658, 3)],
    taxi: { flag: 3.85, perDistance: 1.9, waitingPerHour: 30, confidence: 'estimated' },
    taxiSource: 'typical prairie meter rates',
  },
  {
    id: 'vancouver', name: 'Metro Vancouver', timeZone: 'America/Vancouver', at: [49.2827, -123.1207], radiusKm: 45, scale: 1.2,
    xlScale: 0.94, evidence: 'published-averages',
    airports: [airport('YVR', 'Vancouver Airport', 49.1967, -123.1815, 4, 1.6, 1.27)],
    // BC Passenger Transportation Board Rule 9, GST in: $3.75 for the first
    // 45.95 m, then 10¢ per 45.95 m; $38.93 per hour waiting.
    taxi: { flag: 3.75, perDistance: 2.1763, stepMetres: 45.95, waitingPerHour: 38.93, confidence: 'official' },
    taxiSource: 'BC Passenger Transportation Board common rates',
  },
  {
    id: 'victoria', name: 'Victoria', timeZone: 'America/Vancouver', at: [48.4284, -123.3656], radiusKm: 30, scale: 1.49,
    xlScale: 0.89, evidence: 'published-averages', lyft: false,
    airports: [airport('YYJ', 'Victoria Airport', 48.6469, -123.4258, 3)],
    taxi: { flag: 3.6, perDistance: 2.0, waitingPerHour: 41.7, confidence: 'estimated' },
    taxiSource: 'Victoria meter rates',
  },
  {
    id: 'kelowna', name: 'Kelowna', timeZone: 'America/Vancouver', at: [49.888, -119.496], radiusKm: 30, scale: 1.56,
    xlScale: 0.9, evidence: 'estimated', lyft: false,
    airports: [airport('YLW', 'Kelowna Airport', 49.9561, -119.3778, 3)],
    taxi: { flag: 3.6, perDistance: 2.0, waitingPerHour: 41.7, confidence: 'estimated' },
    taxiSource: 'typical BC meter rates',
  },
];

function caMarket(city: CaCity): Market {
  const xlScale = city.xlScale ?? 1;
  return {
    id: city.id,
    name: city.name,
    country: 'CA',
    currency: 'CAD',
    timeZone: city.timeZone,
    latitude: city.at[0],
    longitude: city.at[1],
    radiusKm: city.radiusKm,
    airports: city.airports.map((a) => ({
      ...a,
      premium: a.premium ?? CA_AIRPORT_PREMIUM,
      xlPremium: a.xlPremium ?? CA_AIRPORT_XL_PREMIUM,
    })),
    services: [
      // Edmonton's fitted Uber and Lyft rates, every size, scaled to this city.
      ...EDMONTON_SERVICES.filter((s) => s.rates.kind === 'rideshare')
        .filter((s) => city.lyft !== false || s.provider !== 'lyft')
        .map((s) => ({
          ...s,
          rates: scaleRates(s.rates as RideshareRates, city.scale * (s.seats >= 6 ? xlScale : 1)),
          checked: CHECKED_CA,
        })),
      taxi('CA', { checked: CHECKED_CA, ...city.taxi }),
    ],
    evidence: city.evidence,
    taxiSource: city.taxiSource,
  };
}

export const EDMONTON: Market = {
  id: 'edmonton',
  name: 'Edmonton',
  country: 'CA',
  currency: 'CAD',
  timeZone: 'America/Edmonton',
  latitude: 53.5461,
  longitude: -113.4938,
  radiusKm: 45,
  airports: [airport('YEG', 'Edmonton Airport', 53.3097, -113.58, 3.25, 1.39, 1.26)],
  services: EDMONTON_SERVICES,
  evidence: 'quotes',
  taxiSource: 'City of Edmonton meter rates',
};

type MxCity = {
  id: string;
  name: string;
  timeZone: string;
  at: [number, number];
  radiusKm: number;
  airports: Airport[];
  scale: number;
  taxi: Omit<TaxiInput, 'checked' | 'confidence'>;
};

// Uber's popular-destination averages: Mexico City MX$103, Guadalajara MX$86,
// Monterrey MX$85. Taxi meters are rough; most riders use apps or sitios.
const MX_CITIES: MxCity[] = [
  {
    id: 'mexico-city', name: 'Mexico City', timeZone: 'America/Mexico_City', at: [19.4326, -99.1332], radiusKm: 40,
    scale: 1.05,
    airports: [airport('MEX', 'Mexico City Airport', 19.4361, -99.0719, 0)],
    taxi: { flag: 10.5, perDistance: 5.2, stepMetres: 250, waitingPerHour: 104 },
  },
  {
    id: 'guadalajara', name: 'Guadalajara', timeZone: 'America/Mexico_City', at: [20.6597, -103.3496], radiusKm: 35,
    scale: 0.88,
    airports: [airport('GDL', 'Guadalajara Airport', 20.5218, -103.3112, 0)],
    taxi: { flag: 12, perDistance: 6, waitingPerHour: 90 },
  },
  {
    id: 'monterrey', name: 'Monterrey', timeZone: 'America/Monterrey', at: [25.6866, -100.3161], radiusKm: 35, scale: 0.87,
    airports: [airport('MTY', 'Monterrey Airport', 25.7785, -100.1069, 0)],
    taxi: { flag: 15, perDistance: 7, waitingPerHour: 90 },
  },
];

function mxMarket(city: MxCity): Market {
  return {
    id: city.id,
    name: city.name,
    country: 'MX',
    currency: 'MXN',
    timeZone: city.timeZone,
    latitude: city.at[0],
    longitude: city.at[1],
    radiusKm: city.radiusKm,
    airports: city.airports,
    services: [
      ...rideshareServices(scaleRates(MX_UBERX, city.scale), CHECKED_CA, { lyft: false }),
      taxi('MX', { ...city.taxi, confidence: 'estimated', checked: CHECKED_CA }),
    ],
    evidence: 'estimated',
    taxiSource: 'approximate local meter rates',
  };
}

export const MARKETS: Market[] = [
  EDMONTON,
  ...CA_CITIES.map(caMarket),
  ...US_CITIES.map(usMarket),
  ...MX_CITIES.map(mxMarket),
];

// Stand-ins for pickups outside every market: national middles, with wide ranges.
const FALLBACKS: Record<Country, Market> = {
  US: {
    ...usMarket({
      id: 'us-other', name: 'this area', timeZone: CT, at: [39.8, -98.6], radiusKm: 0, scale: 1.0,
      evidence: 'estimated', airports: [],
    }),
    fallback: true,
  },
  CA: {
    ...caMarket({
      id: 'ca-other', name: 'this area', timeZone: 'America/Toronto', at: [56, -96], radiusKm: 0, scale: 1.2,
      evidence: 'estimated', airports: [], taxi: { flag: 4.0, perDistance: 1.9, waitingPerHour: 30, confidence: 'estimated' },
      taxiSource: 'typical Canadian meter rates',
    }),
    fallback: true,
  },
  MX: {
    ...mxMarket({
      id: 'mx-other', name: 'this area', timeZone: 'America/Mexico_City', at: [23.6, -102.5], radiusKm: 0, scale: 0.9,
      airports: [], taxi: { flag: 12, perDistance: 6, waitingPerHour: 90 },
    }),
    fallback: true,
  },
};

type LatLng = { latitude: number; longitude: number };

/** Straight-line distance in km between two points. */
export function kmBetween(a: LatLng, b: LatLng): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function countryFromCode(code?: string): Country | null {
  const upper = code?.toUpperCase();
  return upper === 'US' || upper === 'CA' || upper === 'MX' ? upper : null;
}

/**
 * The market a pickup belongs to: the nearest market centre whose radius
 * covers it, in the pickup's country when that is known (so Windsor isn't
 * priced as Detroit). Anywhere else gets a national stand-in with wide ranges.
 */
export function findMarket(place: LatLng & { countryCode?: string }): Market {
  const country = countryFromCode(place.countryCode);
  let best: Market | null = null;
  let bestKm = Infinity;
  let nearest: Market = MARKETS[0];
  let nearestKm = Infinity;
  for (const market of MARKETS) {
    if (country && market.country !== country) continue;
    const km = kmBetween(place, market);
    if (km < nearestKm) {
      nearest = market;
      nearestKm = km;
    }
    if (km <= market.radiusKm && km < bestKm) {
      best = market;
      bestKm = km;
    }
  }
  return best ?? FALLBACKS[country ?? nearest.country];
}

const AIRPORT_WORDS = /\b(airport|a[ée]roport|aeropuerto|terminal)\b/i;

/**
 * The airport at a place in this market, if the place is at one: right by the
 * terminal, or a little further out when the place is named as the airport
 * (big airports spread several km). A city-centre spot near a small airport,
 * like downtown Toronto by Billy Bishop, doesn't count.
 */
export function airportAt(
  place: LatLng & { name?: string; address?: string },
  market: Market,
  radiusKm = 1.5,
): Airport | null {
  const label = `${place.name ?? ''} ${place.address ?? ''}`;
  return (
    market.airports.find((a) => {
      const km = kmBetween(place, a);
      if (km <= radiusKm) return true;
      const named = AIRPORT_WORDS.test(label) || new RegExp(`\\b${a.code}\\b`).test(label);
      return named && km <= 8;
    }) ?? null
  );
}

export function marketById(id: string): Market | undefined {
  return MARKETS.find((m) => m.id === id);
}

const CURRENCY_NAMES: Record<Currency, string> = {
  USD: 'US dollars',
  CAD: 'Canadian dollars',
  MXN: 'Mexican pesos',
};

export function currencyName(currency: Currency): string {
  return CURRENCY_NAMES[currency];
}
