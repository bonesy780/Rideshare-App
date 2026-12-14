# Rideshare

A website and phone app (iPhone and Android) that compares estimated ride costs across Uber, Lyft and taxis. **Compare every ride. Pay less, ride better.**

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
2. Edmonton fare estimator (done): `src/fares/`
3. Comparison screen (done): pickup and drop-off, estimates sorted by price, buttons to open each app
4. Test builds for friends (TestFlight and an Android test link)

## Fare estimates

`src/fares/rates.ts` holds the fare rules for each service, and `src/fares/estimate.ts` turns a trip's driving distance and time into a price range, cheapest first. Run the tests with `npm test`.

- **Taxi** rates are official, from the City of Edmonton [Vehicle for Hire Bylaw 17400](https://webdocs.edmonton.ca/bylaws/17400-Vehicle-for-Hire-Bylaw-C-20250401.pdf): $4.10 for the first 135 m, $0.25 per further 135 m, $30/hour waiting, plus the City's 13.29% fuel surcharge.
- **Uber and Lyft** don't publish Edmonton rate cards, so their numbers are starting estimates. To tune them, request quotes in each app for a few trips of different lengths (without booking), note the price, distance and time, and adjust the values in `rates.ts`.

## Maps services

Address search uses OpenStreetMap's free [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) service and driving routes use the free [OSRM demo server](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server). Neither needs an API key, but both are only meant for light use, so switch `src/places/` to Google Maps or Mapbox before a public launch.

### Making estimates more accurate

- **Time of day** (`src/fares/demand.ts`): rush hours and Friday/Saturday late nights count as busy, which means slower trips and a wider price range for Uber and Lyft surges. Small hours count as quiet.
- **Airport:** trips starting or ending at Edmonton International add the $3.25 airport fee to Uber and Lyft.
- **Real prices from riders:** after someone taps a fare, the app asks what Uber or Lyft actually showed. Reports go to a Supabase table (`supabase/fare_reports.sql`) and are used to refit `rates.ts`. To switch this on, set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (locally in `.env`, and as repository variables for the website build).

Uber's API terms forbid using it for price comparison, and Lyft's public API has been retired, so live prices can't be pulled legitimately. Estimates plus real reports are the accurate, allowed route.

Prices shown are estimates. Real fares vary with surge pricing, traffic and route.
