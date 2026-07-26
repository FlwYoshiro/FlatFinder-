import { getDistrictByName } from "../config/nepalLocations";

/** Strict district match for filters (avoids loose substring false positives). */
export function listingMatchesDistrict(listing, district) {
  if (!district?.name) return true;

  const target = district.name.trim().toLowerCase();
  const fields = [listing.district, listing.city, listing.suburb, listing.address]
    .filter(Boolean)
    .map((s) => String(s).trim().toLowerCase());

  if (fields.some((f) => f === target)) return true;

  const listingDistrict = getDistrictByName(listing.district || listing.city);
  const selected = getDistrictByName(district.name);
  if (listingDistrict && selected) {
    return listingDistrict.id === selected.id;
  }

  return false;
}
