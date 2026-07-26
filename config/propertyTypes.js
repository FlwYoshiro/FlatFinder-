/** UI property categories (home filters & add listing) */
export const PROPERTY_CATEGORIES = [
  { id: "all", label: "All", icon: "grid-outline" },
  { id: "house", label: "Houses", icon: "home-outline" },
  { id: "villa", label: "Villa", icon: "business-outline" },
  { id: "flat", label: "Flat", icon: "layers-outline" },
  { id: "apartment", label: "Apartment", icon: "business-outline" },
];

export const LISTING_TYPES = ["House", "Villa", "Flat", "Apartment"];

export const FURNISHING_OPTIONS = ["Unfurnished", "Semi-Furnished", "Fully Furnished"];
export const CONDITION_OPTIONS = ["Average", "Good", "Excellent"];

/** ML / pricing multipliers by category */
export const TYPE_PRICE_MULTIPLIER = {
  House: 1.25,
  Villa: 1.55,
  Flat: 1.0,
  Apartment: 1.12,
};

export const TYPE_BASE_SQFT = {
  House: 1200,
  Villa: 2200,
  Flat: 750,
  Apartment: 950,
};

/** Legacy dataset encoding for linear model one-hot columns. */
export function mapPropertyTypeToModelEncoding(type) {
  const t = normalizeListingType(type);
  const map = {
    Flat: "Entire Flat",
    Apartment: "Studio",
    House: "Entire Flat",
    Villa: "Entire Flat",
  };
  return map[t] || "Entire Flat";
}

export function normalizeListingType(type) {
  if (!type) return "Flat";
  const t = String(type).toLowerCase();
  if (t.includes("villa")) return "Villa";
  if (t.includes("house")) return "House";
  if (t.includes("apartment")) return "Apartment";
  if (t.includes("flat")) return "Flat";
  if (["private room", "shared room", "studio", "bedsit", "entire flat"].includes(t)) {
    if (t.includes("entire")) return "Flat";
    return "Apartment";
  }
  return LISTING_TYPES.includes(type) ? type : "Flat";
}

export function matchesCategory(listing, categoryId) {
  if (!categoryId || categoryId === "all") return true;
  const type = normalizeListingType(listing.type || listing.propertyCategory);
  const map = { house: "House", villa: "Villa", flat: "Flat", apartment: "Apartment" };
  return type === map[categoryId];
}
