import { getListings } from "./firestoreService";
import { buildDistrictAnalyticsFromListings } from "./districtAnalyticsService";
import { normalizeListingType } from "../config/propertyTypes";
import { isAvailableListing, isPublicListing } from "../helpers/roles";

/** Platform activity comes from Firestore; synthetic bundled records are not market data. */
export async function getDashboardAnalytics() {
  const listings = await getListings({ maxResults: 500 });
  const activeListings = listings.filter(
    (listing) => !listing.isDemoData && isPublicListing(listing) && isAvailableListing(listing)
  );
  const pricedListings = activeListings
    .map((listing) => Number(listing.price))
    .filter((price) => Number.isFinite(price) && price > 0);
  const typeCounts = {};

  activeListings.forEach((listing) => {
    const type = normalizeListingType(listing.type);
    typeCounts[type] = (typeCounts[type] || 0) + 1;
  });

  return {
    marketDataVerified: false,
    listings,
    appListingCount: activeListings.length,
    liveListingCount: activeListings.length,
    appAvgRentNpr: pricedListings.length
      ? Math.round(pricedListings.reduce((sum, price) => sum + price, 0) / pricedListings.length)
      : null,
    appTypeChart: Object.entries(typeCounts).map(([name, count]) => ({ name, count })),
    districtChart: buildDistrictAnalyticsFromListings(activeListings),
    modelMetrics: [],
  };
}
