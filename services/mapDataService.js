import { getDistrictByName, NEPAL_DISTRICTS } from "../config/nepalLocations";
import { listingMatchesDistrict } from "../helpers/districtMatch";
import { mergeLiveAndSampleListings } from "./liveListingsService";
import { getAllDistrictRentAnalytics } from "./districtAnalyticsService";

/** Default view — all of Nepal */
export const NEPAL_MAP_REGION = {
  latitude: 27.95,
  longitude: 84.25,
  latitudeDelta: 9,
  longitudeDelta: 9,
};

export function regionForDistrict(d) {
  const lat = d.lat ?? d.latitude;
  const lng = d.lng ?? d.longitude;
  return {
    latitude: lat,
    longitude: lng,
    latitudeDelta: 0.4,
    longitudeDelta: 0.4,
  };
}

/** Attach coordinates from district config when listing has none */
export function normalizeListingCoords(listing) {
  if (listing.latitude != null && listing.longitude != null) {
    return listing;
  }
  const d = getDistrictByName(listing.district || listing.city);
  if (!d) return listing;
  return {
    ...listing,
    latitude: d.lat,
    longitude: d.lng,
    district: listing.district || d.name,
    _coordsFromDistrict: true,
  };
}

export function buildMapDataFromListings(firestoreListings) {
  const merged = mergeLiveAndSampleListings(firestoreListings ?? [], { includeSamples: false });
  const normalized = merged
    .map(normalizeListingCoords)
    .filter((l) => l.latitude != null && l.longitude != null);
  return normalized;
}

export async function getMapData(firestoreListings = null) {
  const listings = firestoreListings
    ? buildMapDataFromListings(firestoreListings)
    : buildMapDataFromListings([]);
  const districts = await getAllDistrictRentAnalytics();

  return {
    listings,
    districts,
    districtCount: NEPAL_DISTRICTS.length,
  };
}

export function listingsInDistrict(listings, districtName) {
  if (!districtName) return listings;
  const district = getDistrictByName(districtName) || { name: districtName };
  return listings.filter((l) => listingMatchesDistrict(l, district));
}
