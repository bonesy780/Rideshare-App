import { suggestPlaces } from '../src/places/geocode';
const qs: [string, number?, number?][] = [['westin bay', 49.19, -123.18], ['space nee'], ['4341 n 70th', 33.43, -112.0], ['rogers pl', 53.54, -113.49], ['yvr'], ['times sq'], ['starbucks', 47.61, -122.33], ['union station', 41.88, -87.63], ['cn tow'], ['10220 104 ave']];
(async () => {
  for (const [q, lat, lon] of qs) {
    try {
      const r = await suggestPlaces(q, lat !== undefined ? { latitude: lat, longitude: lon! } : null);
      console.log(`::notice title=suggest ${q}::${r.length} | ${r.slice(0, 3).map((p) => `${p.name} / ${p.address}`).join(' || ')}`);
    } catch (e) { console.log(`::notice title=suggest ${q}::ERROR ${e}`); }
    await new Promise((res) => setTimeout(res, 600));
  }
})();
