/** Keep legacy seller/renter roles readable while treating every account uniformly. */
export function normalizeRole(role) {
  if (role === "admin") return "admin";
  return "user";
}

export function canPostListings(role) {
  return normalizeRole(role) === "user" || normalizeRole(role) === "admin";
}

/** Public browse: approved live docs and local catalog samples. Missing status = legacy approved. */
export function isPublicListing(listing) {
  if (!listing) return false;
  if (listing.isSample) return true;
  const status = listing.moderationStatus || "approved";
  return status === "approved";
}

export function isAvailableListing(listing) {
  if (!listing) return false;
  if (listing.availability === "unavailable") return false;
  if (listing.available === 0) return false;
  if (listing.availability === "booked" && listing.bookedUntil) {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    if (listing.bookedUntil > today) return false;
  }
  return true;
}
