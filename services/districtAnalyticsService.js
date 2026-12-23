import { NEPAL_DISTRICTS } from "../config/nepalLocations";
import { getListings } from "./firestoreService";
import { LISTING_TYPES, normalizeListingType } from "../config/propertyTypes";

function aggregateByDistrict(listings) {
  const byDistrict = {};
  listings.forEach((l) => {
    const key = l.district || l.city;
    if (!key) return;
    if (!byDistrict[key]) byDistrict[key] = { count: 0, total: 0, byType: {} };
    byDistrict[key].count += 1;
    byDistrict[key].total += Number(l.price) || 0;
    const type = normalizeListingType(l.type);
    if (!byDistrict[key].byType[type]) {
      byDistrict[key].byType[type] = { count: 0, total: 0 };
    }
    byDistrict[key].byType[type].count += 1;
    byDistrict[key].byType[type].total += Number(l.price) || 0;
  });
  return byDistrict;
}

function buildRentByType(actualByType = {}) {
  return LISTING_TYPES.flatMap((type) => {
    const fromListings = actualByType?.[type];
    if (!fromListings?.count) return [];
    return {
      type,
      avgRent: Math.round(fromListings.total / fromListings.count),
      listingCount: fromListings.count,
      hasListings: true,
    };
  });
}

/**
 * Build district analytics from an in-memory listing set (for live map refresh).
 */
export function buildDistrictAnalyticsFromListings(listings) {
  const byDistrict = aggregateByDistrict(listings || []);
  return NEPAL_DISTRICTS.map((d) => {
    const actual = byDistrict[d.name];
    const rentByType = buildRentByType(actual?.byType);
    const avgFromListings = actual?.count
      ? Math.round(actual.total / actual.count)
      : null;

    return {
      id: d.id,
      district: d.name,
      zone: d.zone,
      lat: d.lat,
      lng: d.lng,
      avgRent: avgFromListings,
      rentByType,
      listingCount: actual?.count ?? 0,
      popularity: d.popularity,
      hasListings: (actual?.count ?? 0) > 0,
    };
  }).sort((a, b) => b.avgRent - a.avgRent);
}

/**
 * Analytics for districts with actual Firestore listings only.
 */
export async function getAllDistrictRentAnalytics() {
  const firestoreListings = await getListings({ maxResults: 500 });
  return buildDistrictAnalyticsFromListings(firestoreListings);
}

export function getDistrictChartSummary(districtData) {
  const withListings = districtData.filter((d) => d.hasListings);
  const top = [...districtData].slice(0, 5);
  return {
    totalDistricts: districtData.length,
    districtsWithListings: withListings.length,
    highestRent: districtData[0],
    lowestRent: districtData[districtData.length - 1],
    topDestinations: top,
  };
}
