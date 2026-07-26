import { NEPAL_DISTRICTS } from "../config/nepalLocations";
import { computeMonthlyRent } from "../config/rentPricing";
import { getSampleListings } from "../data/sampleListings";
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

function buildRentByType(districtConfig, actualByType) {
  return LISTING_TYPES.map((type) => {
    const fromListings = actualByType?.[type];
    const predicted = computeMonthlyRent({
      district: districtConfig.name,
      type,
      rooms: type === "Villa" ? 4 : type === "House" ? 3 : 2,
      areaSqft: type === "Villa" ? 2200 : type === "House" ? 1200 : 850,
      furnishing: "Semi-Furnished",
      condition: "Good",
      popularity: districtConfig.popularity,
    });
    const avgRent = fromListings?.count
      ? Math.round(fromListings.total / fromListings.count)
      : predicted;
    return {
      type,
      avgRent,
      predictedRent: predicted,
      listingCount: fromListings?.count ?? 0,
      hasListings: (fromListings?.count ?? 0) > 0,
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
    const rentByType = buildRentByType(d, actual?.byType);
    const predictedRent = computeMonthlyRent({
      district: d.name,
      type: "Flat",
      rooms: 2,
      areaSqft: 850,
      furnishing: "Semi-Furnished",
      condition: "Good",
      popularity: d.popularity,
    });
    const avgFromListings = actual?.count
      ? Math.round(actual.total / actual.count)
      : null;

    return {
      id: d.id,
      district: d.name,
      zone: d.zone,
      lat: d.lat,
      lng: d.lng,
      avgRent: avgFromListings ?? predictedRent,
      predictedRent,
      rentByType,
      listingCount: actual?.count ?? 0,
      popularity: d.popularity,
      hasListings: (actual?.count ?? 0) > 0,
    };
  }).sort((a, b) => b.avgRent - a.avgRent);
}

/**
 * Analytics for all configured Nepal districts (samples + Firestore listings).
 */
export async function getAllDistrictRentAnalytics() {
  try {
  const firestoreListings = await getListings({ maxResults: 500 }).catch(() => []);
  const liveTitles = new Set(
    firestoreListings.map((l) => l.title?.toLowerCase().trim()).filter(Boolean)
  );
  let samples = [];
  try {
    samples = getSampleListings().filter(
      (s) => !liveTitles.has(s.title?.toLowerCase().trim())
    );
  } catch {
    samples = [];
  }
  return buildDistrictAnalyticsFromListings([...firestoreListings, ...samples]);
  } catch (err) {
    console.warn("[getAllDistrictRentAnalytics]", err?.message);
    return buildDistrictAnalyticsFromListings([]);
  }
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
