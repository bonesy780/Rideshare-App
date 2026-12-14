import { searchPlaces } from '../src/places/geocode';
import { getTrip } from '../src/places/route';
import { quoteTrip } from '../src/fares/estimate';
import { demandLevel, trafficFactor } from '../src/fares/demand';
import { findMarket } from '../src/fares/markets';

const trips: [string, string][] = [
  ['Times Square', 'JFK Airport'],
  ['Union Station Chicago', "O'Hare Airport"],
  ['LAX', 'Santa Monica Pier'],
  ['Space Needle', 'Seattle-Tacoma International Airport'],
  ['CN Tower', 'Toronto Pearson Airport'],
  ['YVR', 'Westin Bayshore Vancouver'],
  ['Calgary Tower', 'Calgary International Airport'],
  ['Montreal Trudeau airport', 'Old Montreal'],
  ['West Edmonton Mall', 'Rogers Place Edmonton'],
  ['4341 north 70 street scottsdale', 'Phoenix Sky Harbor Airport'],
  ['Fenway Park', 'Logan Airport'],
  ['Bellagio Las Vegas', 'Harry Reid International Airport'],
  ['Parliament Hill Ottawa', 'ByWard Market'],
  ['Halifax Citadel', 'Halifax Stanfield Airport'],
  ['1600 pennsylvania ave washington', 'Reagan National Airport'],
  ['350 5th ave new york', 'Brooklyn Bridge'],
  ['Pike Place Market', 'Space Needle'],
  ['Denver Union Station', 'Denver International Airport'],
  ['Dallas Fort Worth airport', 'AT&T Stadium'],
  ['Zocalo Mexico City', 'Mexico City airport'],
  ['Golden Gate Park', 'SFO'],
  ['10220 104 ave edmonton', 'Edmonton International Airport'],
];
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const [start, end] = [Number(process.argv[2] ?? 0), Number(process.argv[3] ?? trips.length)];
  for (const [a, b] of trips.slice(start, end)) {
    try {
      const [from] = await searchPlaces(a); await pause(1200);
      const [to] = await searchPlaces(b, from); await pause(1200);
      if (!from || !to) { console.log(`::notice title=QA ${a} -> ${b}::NOT FOUND from=${!!from} to=${!!to}`); continue; }
      const m = findMarket(from);
      const level = demandLevel(new Date(), m.timeZone);
      const trip = await getTrip(from, to, trafficFactor(level));
      const q = quoteTrip(from, to, trip, { demand: level });
      const e = Object.fromEntries(q.estimates.map((x) => [x.service.id, `${x.fare.toFixed(0)}(${x.low.toFixed(0)}-${x.high.toFixed(0)})`]));
      console.log(`::notice title=QA ${a} -> ${b}::[${from.name} | ${from.address}] -> [${to.name} | ${to.address}] ${trip.distanceKm}km ${trip.durationMin}min mkt=${q.market.id} ap=${q.airport?.code ?? '-'} ${level} uberx=${e.uberx} lyft=${e.lyft ?? '-'} xl=${e.uberxl} taxi=${e.taxi}`);
      await pause(1000);
    } catch (err) {
      console.log(`::notice title=QA ${a} -> ${b}::ERROR ${err}`);
    }
  }
})();
