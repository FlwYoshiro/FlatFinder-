import { normalizeListingType } from "../config/propertyTypes";
import {
  imageForListing,
  DEFAULT_LISTING_IMAGE,
  isUserUploadedImage,
  shouldReplaceGenericImage,
} from "../config/propertyImages";
import { getDistrictByName } from "../config/nepalLocations";

/** Valid URI for React Native Image */
export function resolveListingImageUri(listing, index = 0) {
  const raw = listing?.imageUrl || listing?.image || listing?.photoUrl;

  if (isUserUploadedImage(raw)) {
    return raw;
  }

  if (raw && typeof raw === "string" && raw.startsWith("http") && !shouldReplaceGenericImage(raw)) {
    return raw;
  }

  return imageForListing(listing, index);
}

/** Normalize fields used across Home, Maps, Detail */
export function enrichListing(listing, index = 0) {
  const district = listing.district || listing.city;
  const d = getDistrictByName(district);
  const type = normalizeListingType(listing.type || listing.property_type);
  const imageUri = resolveListingImageUri({ ...listing, type }, index);

  return {
    ...listing,
    type,
    district: district || d?.name || "Kathmandu",
    city: listing.city || district || d?.name || "Nepal",
    image: imageUri,
    imageUrl: isUserUploadedImage(listing?.imageUrl || listing?.image)
      ? listing.imageUrl || listing.image
      : imageUri,
    latitude: listing.latitude ?? d?.lat,
    longitude: listing.longitude ?? d?.lng,
    rating: listing.rating ?? 4.0 + (index % 5) * 0.15,
    updatedAtMs: listing.updatedAt?.toMillis?.() ?? listing.updatedAt?.seconds
      ? listing.updatedAt.seconds * 1000
      : Date.now(),
  };
}

export function sortListingsNewestFirst(listings) {
  return [...listings].sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
}
