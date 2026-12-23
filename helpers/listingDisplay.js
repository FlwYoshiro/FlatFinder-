import { normalizeListingType } from "../config/propertyTypes";
import { getDistrictByName } from "../config/nepalLocations";

/** Return only a supplied photo; missing photos use the UI placeholder. */
export function resolveListingImageUri(listing, index = 0) {
  const raw = listing?.imageUrl || listing?.image || listing?.photoUrl;
  return typeof raw === "string" && /^(https?:\/\/|data:image\/)/i.test(raw) ? raw : null;
}

/** Normalize fields used across Home, Maps, Detail */
export function enrichListing(listing, index = 0) {
  const district = listing.district || listing.city || "";
  const d = getDistrictByName(district);
  const type = normalizeListingType(listing.type || listing.property_type);
  const imageUri = resolveListingImageUri({ ...listing, type }, index);
  const updatedAtMs =
    listing.updatedAt?.toMillis?.() ??
    (listing.updatedAt?.seconds ? listing.updatedAt.seconds * 1000 : 0);

  return {
    ...listing,
    type,
    district: district || d?.name || "",
    city: listing.city || district || d?.name || "",
    image: imageUri,
    imageUrl: imageUri,
    latitude: listing.latitude ?? d?.lat,
    longitude: listing.longitude ?? d?.lng,
    updatedAtMs,
  };
}

export function sortListingsNewestFirst(listings) {
  return [...listings].sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
}
