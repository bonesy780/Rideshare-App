import { searchPlaces } from '../src/places/geocode';
const queries = ['4341 north 70 street scottsdale', '4341 N 70th St, Scottsdale, AZ', 'Westin Bayshore Vancouver', 'YVR', '10220 104 Ave NW Edmonton'];
(async () => {
  for (const q of queries) {
    try {
      const r = await searchPlaces(q);
      console.log(`::notice title=probe ${q}::${r.length} | ${r.slice(0, 2).map((p) => `${p.name} / ${p.address} @${p.latitude.toFixed(4)},${p.longitude.toFixed(4)}`).join(' || ')}`);
    } catch (e) { console.log(`::notice title=probe ${q}::ERROR ${e}`); }
    await new Promise((r) => setTimeout(r, 1200));
  }
})();
