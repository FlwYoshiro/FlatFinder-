import { matchesCategory } from "../config/propertyTypes";
import { listingMatchesDistrict } from "./districtMatch";
import { isAvailableListing } from "./roles";

export const SORT_OPTIONS = [
  { id: "relevant", label: "Most relevant" },
  { id: "recommended", label: "Recommended" },
  { id: "newest", label: "Recently added" },
  { id: "price_asc", label: "Lowest price" },
  { id: "price_desc", label: "Highest price" },
];

export const FACILITY_OPTIONS = ["wifi", "parking", "water", "security", "garden", "furnished"];

function createdMs(listing) {
  if (typeof listing.createdAt?.toMillis === "function") return listing.createdAt.toMillis();
  if (listing.createdAt?.seconds) return listing.createdAt.seconds * 1000;
  return listing.updatedAtMs || 0;
}

function hasFacility(listing, facility) {
  const blob = `${listing.tag || ""} ${listing.amenities || ""} ${listing.furnishing || ""}`.toLowerCase();
  if (facility === "furnished") return blob.includes("furnish");
  return blob.includes(facility);
}

/**
 * Apply combined search filters. Listings should already be text-ranked when a query is set.
 */
export function applyListingFilters(listings, filters = {}) {
  let list = [...listings];

  if (filters.category && filters.category !== "all") {
    list = list.filter((l) => matchesCategory(l, filters.category));
  }
  if (filters.district?.name) {
    list = list.filter((l) => listingMatchesDistrict(l, filters.district));
  }
  if (filters.minPrice) {
    const min = Number(filters.minPrice);
    if (!Number.isNaN(min)) list = list.filter((l) => Number(l.price) >= min);
  }
  if (filters.maxPrice) {
    const max = Number(filters.maxPrice);
    if (!Number.isNaN(max)) list = list.filter((l) => Number(l.price) <= max);
  }
  if (filters.bedrooms) {
    const beds = Number(filters.bedrooms);
    if (!Number.isNaN(beds)) list = list.filter((l) => Number(l.rooms) >= beds);
  }
  if (filters.bathrooms) {
    const baths = Number(filters.bathrooms);
    if (!Number.isNaN(baths)) {
      list = list.filter((l) => l.bathrooms == null || Number(l.bathrooms) >= baths);
    }
  }
  if (filters.furnishing && filters.furnishing !== "Any") {
    list = list.filter((l) => (l.furnishing || "").toLowerCase() === filters.furnishing.toLowerCase());
  }
  if (filters.facilities?.length) {
    list = list.filter((l) => filters.facilities.every((f) => hasFacility(l, f)));
  }
  if (filters.availability !== "any") {
    list = list.filter((l) => isAvailableListing(l));
  }
  if (filters.type && filters.type !== "Any") {
    list = list.filter((l) => (l.type || "").toLowerCase() === filters.type.toLowerCase());
  }

  const sort = filters.sort || "relevant";
  if (sort === "price_asc") list.sort((a, b) => Number(a.price) - Number(b.price));
  else if (sort === "price_desc") list.sort((a, b) => Number(b.price) - Number(a.price));
  else if (sort === "newest") list.sort((a, b) => createdMs(b) - createdMs(a));
  else if (sort === "recommended") {
    list.sort((a, b) => (b.recommendScore || 0) - (a.recommendScore || 0));
  }

  return list;
}
