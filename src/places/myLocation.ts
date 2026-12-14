import * as Location from 'expo-location';

import { placeAt } from './geocode';
import { Place } from './types';

export class LocationError extends Error {}

/** Asks for permission, reads the rider's position once and turns it into a pickup. Nothing is stored. */
export async function myLocation(): Promise<Place> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    throw new LocationError('Location is off for this app. Allow it in your settings, or type an address.');
  }
  let position;
  try {
    position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  } catch {
    throw new LocationError("Couldn't find your location. Try again, or type an address.");
  }
  return placeAt(position.coords.latitude, position.coords.longitude);
}
