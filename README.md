# Rideshare

A website and phone app (iPhone and Android) that compares estimated ride costs across Uber, Lyft and taxis. **Compare every ride. Pay less, ride better.** Covers about 85 cities across the US, Canada (21 cities, every major one) and Mexico, with rough prices anywhere else.

## Website

The website is built from this same code and published to GitHub Pages at https://bonesy780.github.io/Rideshare-App/ each time `main` changes (see `.github/workflows/deploy-web.yml`). To build it yourself: `npm run build:web`, which writes the site to `dist/`.

## Run it on your phone

1. Install [Node.js](https://nodejs.org) (version 20 or newer).
2. Install the **Expo Go** app on your phone (App Store or Google Play).
3. In this folder:

   ```bash
   npm install
   npm start
   ```

4. Scan the QR code from the terminal with your phone camera (iPhone) or the Expo Go app (Android).

## Plan

1. Set up the Expo app (done)
2. Fare estimator (done): `src/fares/`, Edmonton first, now North America
3. Comparison screen (done): pickup and drop-off, estimates sorted by price, buttons to open each app
4. Test builds for friends (TestFlight and an Android test link)

## Fare estimates

`src/fares/markets.ts` lists every city the app prices: its currency, time zone, airports and fees, and the rules for each service. The pickup decides the city (`findMarket`); pickups outside every city get national middle prices with wide ranges. `src/fares/rates.ts` holds Edmonton's rules, and `src/fares/estimate.ts` turns a trip's driving distance and time into a price range, cheapest first. Run the tests with `npm test`.

- **Uber and Lyft** price trips upfront, so old rate cards mislead (they were about 50% high in Edmonton). US prices are fitted to the 223 average UberX prices Uber publishes on its city pages (`src/fares/calibration.ts`): the fit is off by 6.5% on average and within 15% on 90% of routes, and the tests check it. Edmonton is fitted to real quotes; the other 20 Canadian cities scale Edmonton by the average prices Uber publishes for 30 in-town routes and 8 airport routes across Canada, which the tests also check. Lyft is left out where it doesn't operate (Victoria, Kelowna, Barrie, St. John's). Lyft uses Uber's numbers, since studies find neither consistently cheaper. Markets marked `estimated` borrow from similar cities and show wider ranges.
- **Taxi** rates are each city's regulated meter rates where we found them (Edmonton's from [Bylaw 17400](https://webdocs.edmonton.ca/bylaws/17400-Vehicle-for-Hire-Bylaw-C-20250401.pdf)), marked `official` or `estimated`.

## Maps services

Address search uses OpenStreetMap's free [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) service and driving routes use the free [OSRM demo server](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server). Neither needs an API key, but both are only meant for light use, so switch `src/places/` to Google Maps or Mapbox before a public launch.

### Making estimates more accurate

- **Time of day** (`src/fares/demand.ts`): rush hours and Friday/Saturday late nights count as busy, which means slower trips and a wider price range for Uber and Lyft surges. Small hours count as quiet.
- **Airport:** Uber and Lyft trips starting or ending at an airport cost about 19% more than the same trip in town (from Uber's published prices), plus that airport's rideshare fee.
- **Real prices from riders:** after someone taps a fare, the app asks what Uber or Lyft actually showed. Reports go to a Supabase table (`supabase/fare_reports.sql`) and are used to refit `markets.ts` and `rates.ts`. Sharing is on: the website and app send reports to the project's Supabase database (URL and public key in `src/reports/report.ts`; `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` override them for testing). Read the reports in the Supabase dashboard under Table Editor → fare_reports.

Uber's API terms forbid using it for price comparison, and Lyft's public API has been retired, so live prices can't be pulled legitimately. Estimates plus real reports are the accurate, allowed route.

Prices shown are estimates. Real fares vary with surge pricing, traffic and route.
