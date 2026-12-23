import { getSampleListings } from "../data/sampleListings";
import { enrichListing, sortListingsNewestFirst } from "../helpers/listingDisplay";

export function safeEnrichListing(listing, index = 0) {
  try {
    return enrichListing(listing, index);
  } catch (err) {
    console.warn("[safeEnrichListing]", err?.message);
    return {
      ...listing,
      id: listing.id || `listing-${index}`,
      type: listing.type || "Flat",
      district: listing.district || listing.city || "",
      city: listing.city || listing.district || "",
      price: Number(listing.price) || null,
      image: listing.image || listing.imageUrl,
      updatedAtMs: Date.now(),
    };
  }
}

/** Local Nepal catalog — always available offline / when Firestore is slow. */
export function getCatalogListings() {
  try {
    const samples = getSampleListings();
    return sortListingsNewestFirst(
      samples.map((s, i) => safeEnrichListing({ ...s, isSample: true }, i))
    );
  } catch (err) {
    console.warn("[getCatalogListings]", err?.message);
    return [];
  }
}
