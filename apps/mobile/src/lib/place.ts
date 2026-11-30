import { placeFromCoordinates, placeFromGeocode, readBrowserPlace, type PlaceLookup } from "@farmer/shared";
import * as Location from "expo-location";
import { Platform } from "react-native";

export async function readDevicePlace(): Promise<PlaceLookup> {
  if (Platform.OS === "web") return readBrowserPlace();

  const existing = await Location.getForegroundPermissionsAsync();
  const permission = existing.granted ? existing : await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return { error: "denied" };

  try {
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const { latitude, longitude } = position.coords;
    const [address] = await Location.reverseGeocodeAsync({ latitude, longitude });
    const fromDevice = address
      ? placeFromGeocode({
          countryCode: address.isoCountryCode,
          region: address.region,
          subregion: address.subregion,
          district: address.district,
          city: address.city,
          name: address.name,
        })
      : null;
    if (fromDevice) return fromDevice;
    return (await placeFromCoordinates(latitude, longitude)) ?? { error: "outside" };
  } catch {
    return { error: "unavailable" };
  }
}
