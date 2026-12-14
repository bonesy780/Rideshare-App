// Raw OSRM driving time vs Uber's published average time for the same trip.
const routes: [string, number, number, number, number, number, number][] = [
  ['NYC JFK-MidtownW', 40.6413, -73.7781, 40.759, -73.99, 18 * 1.609, 55],
  ['NYC LGA-MidtownE', 40.7769, -73.874, 40.754, -73.97, 9 * 1.609, 36],
  ['LA LAX-Downtown', 33.9416, -118.4085, 34.0522, -118.2437, 18 * 1.609, 36],
  ['CHI ORD-Loop', 41.9786, -87.9048, 41.881, -87.629, 18 * 1.609, 41],
  ['SEA SEA-CBD', 47.4502, -122.3088, 47.6062, -122.3321, 15 * 1.609, 24],
  ['SF SFO-UnionSq', 37.6213, -122.379, 37.788, -122.4075, 14 * 1.609, 31],
  ['BOS BOS-BackBay', 42.3656, -71.0096, 42.3503, -71.081, 6 * 1.609, 20],
  ['MIA MIA-Downtown', 25.7959, -80.287, 25.7743, -80.1937, 7 * 1.609, 20],
  ['ATL ATL-Midtown', 33.6407, -84.4277, 33.781, -84.383, 12 * 1.609, 24],
  ['DEN DEN-UnionStn', 39.8561, -104.6737, 39.753, -105.0, 24 * 1.609, 33],
  ['PHX PHX-Downtown', 33.4352, -112.0101, 33.4484, -112.074, 6 * 1.609, 15],
  ['LAS LAS-Strip', 36.084, -115.1537, 36.1126, -115.1767, 4 * 1.609, 15],
  ['AUS AUS-Congress', 30.1975, -97.6664, 30.2672, -97.7431, 9 * 1.609, 21],
  ['PHL PHL-Rittenhouse', 39.8744, -75.2424, 39.9496, -75.1718, 9 * 1.609, 22],
  ['HOU IAH-Downtown', 29.9902, -95.3368, 29.7604, -95.3698, 21 * 1.609, 30],
  ['YVR-Downtown', 49.1967, -123.1815, 49.2827, -123.1207, 12, 27],
  ['YYZ-Downtown', 43.6777, -79.6248, 43.6532, -79.3832, 24, 29],
  ['YYC-Downtown', 51.1215, -114.0076, 51.0447, -114.0719, 20, 23],
  ['YUL-Downtown', 45.4706, -73.7408, 45.5017, -73.5673, 17, 25],
  ['YEG-Downtown', 53.3097, -113.58, 53.5461, -113.4938, 30, 29],
];
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const lines: string[] = [];
  for (const [name, la1, lo1, la2, lo2, km, min] of routes) {
    try {
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${lo1},${la1};${lo2},${la2}?overview=false`);
      const j: any = await r.json();
      const rt = j.routes[0];
      const okm = rt.distance / 1000, omin = rt.duration / 60;
      lines.push(`${name}: osrm ${okm.toFixed(1)}km ${omin.toFixed(1)}min | uber ${km.toFixed(1)}km ${min}min | time x${(min / omin).toFixed(2)} dist x${(km / okm).toFixed(2)}`);
    } catch (e) { lines.push(`${name}: ERROR ${e}`); }
    await pause(1100);
  }
  // Pack into a few annotations (10 per step max).
  for (let i = 0; i < lines.length; i += 5) console.log(`::notice title=traffic ${i}::${lines.slice(i, i + 5).join(' %0A ')}`);
})();
