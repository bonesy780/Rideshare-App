import { DemandLevel, rideshareBand } from './demand';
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
  /** Most likely fare, in Canadian dollars. */
  fare: number;
  /** Likely range, in Canadian dollars. Does not include surge pricing or tips. */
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
  /** True when the trip starts or ends at the airport. */
  airport?: boolean;
};

const roundToCents = (amount: number) => Math.round(amount * 100) / 100;

export function rideshareFare(trip: Trip, rates: RideshareRates): number {
  const metered =
    rates.baseFare + rates.perKm * trip.distanceKm + rates.perMinute * trip.durationMin;
  return roundToCents(Math.max(metered, rates.minimumFare) + rates.bookingFee);
}

export function taxiFare(trip: Trip, rates: MeteredTaxiRates, waitingShare: number): number {
  const metres = trip.distanceKm * 1000;
  const increments = Math.max(0, Math.ceil((metres - rates.incrementMetres) / rates.incrementMetres));
  const waitingHours = (trip.durationMin * waitingShare) / 60;
  const metered =
    rates.initialCharge + increments * rates.incrementCharge + waitingHours * rates.waitingPerHour;
  return roundToCents(metered * (1 + rates.fuelSurcharge));
}

export function estimateFare(
  trip: Trip,
  service: Service,
  { demand = 'normal', airport = false }: EstimateOptions = {},
): FareEstimate {
  const { rates } = service;
  if (rates.kind === 'metered-taxi') {
    return {
      service,
      fare: taxiFare(trip, rates, TAXI_WAITING_SHARE.typical),
      low: taxiFare(trip, rates, TAXI_WAITING_SHARE.low),
      high: taxiFare(trip, rates, TAXI_WAITING_SHARE.high),
    };
  }
  const fare = roundToCents(rideshareFare(trip, rates) + (airport ? AIRPORT_FEE : 0));
  const band = rideshareBand(demand);
  return {
    service,
    fare,
    low: roundToCents(fare * band.low),
    high: roundToCents(fare * band.high),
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
