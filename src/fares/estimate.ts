import { DemandLevel, expectedSurge, rideshareBand } from './demand';
import { Airport, AIRPORT_PREMIUM, airportAt, findMarket, Market } from './markets';
import {
  EDMONTON_SERVICES,
  MeteredTaxiRates,
  RideshareRates,
  Service,
} from './rates';

export type Trip = {
  /** Driving distance in kilometres, from a maps routing service. */
  distanceKm: number;
  /** Expected driving time in minutes, from a maps routing service. */
  durationMin: number;
};

export type FareEstimate = {
  service: Service;
  /** Most likely fare, in the market's currency. */
  fare: number;
  /** Likely range, in the market's currency. Does not include heavy surge pricing or tips. */
  low: number;
  high: number;
};

// Share of a trip a taxi spends stopped or crawling, when the meter charges
// for time instead of distance. Low for a clear run, high for rush hour.
const TAXI_WAITING_SHARE = { low: 0.1, typical: 0.2, high: 0.3 };

// Edmonton International Airport charges Uber and Lyft trips a fee at pickup
// and drop-off, which the apps pass on to the rider.
// Source: https://ride.guru/cities/edmonton-alberta-canada
export const AIRPORT_FEE = 3.25;

export type EstimateOptions = {
  /** How busy it is, which sets how far Uber and Lyft prices may climb. */
  demand?: DemandLevel;
  /** True when the trip starts or ends at the airport (Edmonton's fee unless `airportFee` is given). */
  airport?: boolean;
  /** The airport's rideshare fee, when the trip starts or ends at one. */
  airportFee?: number;
  /** The airport's own premium over in-town prices (AIRPORT_PREMIUM if not given). */
  airportPremium?: number;
  /** The airport's premium for XL-size rides, when it differs. */
  airportXlPremium?: number;
  /** How well real prices back this market's numbers; thinner evidence widens ranges. */
  evidence?: Market['evidence'];
  /** True for a stand-in market outside every covered city. */
  fallback?: boolean;
};

// How much wider than the demand band an Uber or Lyft range gets when the
// market's numbers rest on less evidence. Published averages fit to about 6%
// on average, estimated markets are borrowed from peers, and stand-ins for
// uncovered areas are national middles.
const EVIDENCE_WIDENING = {
  quotes: { low: 1, high: 1 },
  'published-averages': { low: 1, high: 1 },
  estimated: { low: 0.9, high: 1.12 },
  fallback: { low: 0.75, high: 1.3 },
};

const roundToCents = (amount: number) => Math.round(amount * 100) / 100;

export function rideshareFare(trip: Trip, rates: RideshareRates): number {
  const metered =
    rates.baseFare + rates.perKm * trip.distanceKm + rates.perMinute * trip.durationMin;
  return roundToCents(Math.max(metered, rates.minimumFare) + rates.bookingFee);
}

export function taxiFare(trip: Trip, rates: MeteredTaxiRates, waitingShare: number): number {
  const metres = trip.distanceKm * 1000;
  const initialMetres = rates.initialMetres ?? rates.incrementMetres;
  // Round away floating-point dust (e.g. 1.0000000002 increments) before rounding up.
  const steps = Math.round(((metres - initialMetres) / rates.incrementMetres) * 1e6) / 1e6;
  const increments = Math.max(0, Math.ceil(steps));
  const waitingHours = (trip.durationMin * waitingShare) / 60;
  const metered =
    rates.initialCharge + increments * rates.incrementCharge + waitingHours * rates.waitingPerHour;
  return roundToCents(metered * (1 + rates.fuelSurcharge) + (rates.extras ?? 0));
}

export function estimateFare(
  trip: Trip,
  service: Service,
  {
    demand = 'normal',
    airport = false,
    airportFee,
    airportPremium = AIRPORT_PREMIUM,
    airportXlPremium,
    evidence = 'quotes',
    fallback = false,
  }: EstimateOptions = {},
): FareEstimate {
  const atAirport = airport || airportFee !== undefined;
  const { rates } = service;
  if (rates.kind === 'metered-taxi') {
    return {
      service,
      fare: taxiFare(trip, rates, TAXI_WAITING_SHARE.typical),
      low: taxiFare(trip, rates, TAXI_WAITING_SHARE.low),
      high: taxiFare(trip, rates, TAXI_WAITING_SHARE.high),
    };
  }
  // Airport pickups and drop-offs cost more than the same trip in town (see
  // AIRPORT_PREMIUM in markets.ts), plus the airport's own fee.
  const premium = service.seats >= 6 ? (airportXlPremium ?? airportPremium) : airportPremium;
  const surge = expectedSurge(demand);
  const fare = atAirport
    ? roundToCents(rideshareFare(trip, rates) * premium * surge + (airportFee ?? AIRPORT_FEE))
    : roundToCents(rideshareFare(trip, rates) * surge);
  const band = rideshareBand(demand);
  const widen = EVIDENCE_WIDENING[fallback ? 'fallback' : evidence];
  return {
    service,
    fare,
    low: roundToCents(fare * band.low * widen.low),
    high: roundToCents(fare * band.high * widen.high),
  };
}

/** Estimates for every service, cheapest first. */
export function estimateAll(
  trip: Trip,
  services: Service[] = EDMONTON_SERVICES,
  minSeats = 1,
  options: EstimateOptions = {},
): FareEstimate[] {
  if (!(trip.distanceKm >= 0) || !(trip.durationMin >= 0)) {
    throw new Error('Trip distance and duration must be zero or more');
  }
  return services
    .filter((service) => service.seats >= minSeats)
    .map((service) => estimateFare(trip, service, options))
    .sort((a, b) => a.fare - b.fare);
}

export type TripQuote = {
  market: Market;
  /** The airport the trip starts or ends at, if any. */
  airport: Airport | null;
  estimates: FareEstimate[];
};

/**
 * Prices a trip in whichever market the pickup is in: that market's services,
 * currency-local rates, airport fees and evidence-based ranges.
 */
export function quoteTrip(
  from: { latitude: number; longitude: number; countryCode?: string; name?: string; address?: string },
  to: { latitude: number; longitude: number; name?: string; address?: string },
  trip: Trip,
  { minSeats = 1, demand = 'normal' }: { minSeats?: number; demand?: DemandLevel } = {},
): TripQuote {
  const market = findMarket(from);
  const airport = airportAt(from, market) ?? airportAt(to, market);
  const estimates = estimateAll(trip, market.services, minSeats, {
    demand,
    airportFee: airport?.rideshareFee,
    airportPremium: airport?.premium,
    airportXlPremium: airport?.xlPremium,
    evidence: market.evidence,
    fallback: market.fallback,
  });
  return { market, airport, estimates };
}
