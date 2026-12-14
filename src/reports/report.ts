import { FareEstimate, Trip } from '../fares/estimate';
import { Place } from '../places/types';

// Real prices riders saw in the Uber or Lyft app, sent so the estimates can be
// refitted against them (see src/fares/rates.ts). Reports go to a Supabase
// table through its REST API; supabase/fare_reports.sql creates the table.
//
// The URL and public key come from EXPO_PUBLIC_* variables, which Expo builds
// into the app. The public ("anon") key is meant to ship in apps: the table
// only lets it add rows, never read them.

export type FareReport = {
  service_id: string;
  quoted_price: number;
  estimated_price: number;
  distance_km: number;
  duration_min: number;
  // Rounded to about 1 km so a report never pins down someone's address.
  pickup_lat: number;
  pickup_lng: number;
  dropoff_lat: number;
  dropoff_lng: number;
  reported_at: string;
};

export type SupabaseConfig = { url: string; anonKey: string };

export type SubmitResult = 'sent' | 'not-configured';

const MIN_PRICE = 3;
const MAX_PRICE = 500;

const roundCoord = (value: number) => Math.round(value * 100) / 100;

/** The price typed by the rider, or null if it isn't a believable fare. */
export function parsePrice(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const price = Number(cleaned);
  return price >= MIN_PRICE && price <= MAX_PRICE ? price : null;
}

export function buildReport(
  estimate: FareEstimate,
  quotedPrice: number,
  trip: Trip,
  from: Place,
  to: Place,
  now: Date = new Date(),
): FareReport {
  return {
    service_id: estimate.service.id,
    quoted_price: quotedPrice,
    estimated_price: estimate.fare,
    distance_km: trip.distanceKm,
    duration_min: trip.durationMin,
    pickup_lat: roundCoord(from.latitude),
    pickup_lng: roundCoord(from.longitude),
    dropoff_lat: roundCoord(to.latitude),
    dropoff_lng: roundCoord(to.longitude),
    reported_at: now.toISOString(),
  };
}

// The project's Supabase database for shared price reports. The anon key is
// public by design: the table's row-level security only lets it add reports,
// never read, change or delete them. Env vars override these for testing.
export const SUPABASE_URL = 'https://vjsfzxkkhtvxeguttlny.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZqc2Z6eGtraHR2eGVndXR0bG55Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMDU3MTIsImV4cCI6MjExMjc4MTcxMn0.HslhKFtWKidaf-QEJAVxrBBr-8hCGqD6SrsMJaJCYyg';

export function supabaseConfig(): SupabaseConfig | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL || SUPABASE_URL;
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || SUPABASE_ANON_KEY;
  return url && anonKey ? { url: url.replace(/\/$/, ''), anonKey } : null;
}

export function buildSubmitRequest(report: FareReport, config: SupabaseConfig) {
  return {
    url: `${config.url}/rest/v1/fare_reports`,
    init: {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(report),
    },
  };
}

export async function submitReport(
  report: FareReport,
  config: SupabaseConfig | null = supabaseConfig(),
): Promise<SubmitResult> {
  if (!config) return 'not-configured';
  const { url, init } = buildSubmitRequest(report, config);
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`Saving the price failed (${response.status})`);
  }
  return 'sent';
}
