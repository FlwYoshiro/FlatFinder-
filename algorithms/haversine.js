/**
 * algorithms/haversine.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Haversine Formula – calculates the great-circle distance between two
 * geographic coordinates on a sphere (Earth radius ≈ 6371 km).
 *
 * Why Haversine?
 *  • Works correctly over long distances (accounts for Earth's curvature)
 *  • O(1) per call — cheap to run on every listing
 *  • Industry standard for proximity-based flat/room searches
 *
 * Time Complexity  : O(1)
 * Space Complexity : O(1)
 * ─────────────────────────────────────────────────────────────────────────────
 */

const EARTH_RADIUS_KM = 6371;

/**
 * Convert degrees to radians.
 * @param {number} deg
 * @returns {number}
 */
function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Calculate the straight-line distance (km) between two lat/lng pairs
 * using the Haversine formula.
 *
 * @param {number} lat1 - Origin latitude
 * @param {number} lng1 - Origin longitude
 * @param {number} lat2 - Destination latitude
 * @param {number} lng2 - Destination longitude
 * @returns {number} Distance in kilometres
 */
export function haversineDistance(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Sort listings by distance from the user's current location (nearest first).
 *
 * Complexity: O(n log n)  — dominated by the sort step
 *
 * @param {Array}  listings         - Array of listing objects (must have .latitude / .longitude)
 * @param {number} userLat          - User's latitude
 * @param {number} userLng          - User's longitude
 * @param {number} [radiusKm=Infinity] - Optional radius cap in km
 * @returns {Array} Listings annotated with `.distanceKm` and sorted ascending
 */
export function sortByProximity(listings, userLat, userLng, radiusKm = Infinity) {
  return listings
    .filter((l) => l.latitude != null && l.longitude != null)
    .map((l) => ({
      ...l,
      distanceKm: haversineDistance(userLat, userLng, l.latitude, l.longitude),
    }))
    .filter((l) => l.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/**
 * Return only the K nearest listings to the user.
 *
 * @param {Array}  listings  - Array of listing objects
 * @param {number} userLat
 * @param {number} userLng
 * @param {number} k         - Number of nearest results to return
 * @returns {Array}
 */
export function kNearestListings(listings, userLat, userLng, k = 5) {
  return sortByProximity(listings, userLat, userLng).slice(0, k);
}

/**
 * Format a distance value for human-readable display.
 * @param {number} km
 * @returns {string}
 */
export function formatDistance(km) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}
