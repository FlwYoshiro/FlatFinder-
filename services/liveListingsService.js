import { getCatalogListings, safeEnrichListing } from "./catalogService";
import { sortListingsNewestFirst } from "../helpers/listingDisplay";
import { subscribeToListings, subscribeToUserListings } from "./firestoreService";
import { isAvailableListing, isPublicListing } from "../helpers/roles";

const DEFAULT_MAX = 200;

/**
 * Merge Firestore (live) + local catalog samples.
 */
export function mergeLiveAndSampleListings(firestoreListings, { includeSamples = false } = {}) {
  const live = (firestoreListings || [])
    .filter((listing) => !listing.isDemoData && isPublicListing(listing) && isAvailableListing(listing))
    .map((l, i) =>
    safeEnrichListing({ ...l, isLive: true }, i)
  );

  if (!includeSamples) return sortListingsNewestFirst(live);

  const liveTitles = new Set(live.map((l) => l.title?.toLowerCase().trim()).filter(Boolean));
  const samples = getCatalogListings().filter(
    (s) => !liveTitles.has(s.title?.toLowerCase().trim())
  );

  return sortListingsNewestFirst([...live, ...samples]);
}

/**
 * Real-time listings — shows catalog immediately, then merges Firestore.
 */
export function subscribeToLiveListings(callback, options = {}) {
  const { maxResults = DEFAULT_MAX, includeSamples = false } = options;

  let delivered = false;
  let latestFirestoreData = [];
  const deliver = (firestoreData) => {
    latestFirestoreData = firestoreData || [];
    try {
      callback(mergeLiveAndSampleListings(latestFirestoreData, { includeSamples }));
      delivered = true;
    } catch (err) {
      console.warn("[subscribeToLiveListings]", err?.message);
      callback(includeSamples ? getCatalogListings() : []);
    }
  };

  if (includeSamples) {
    deliver([]);
  }

  const unsub = subscribeToListings(
    (firestoreData) => deliver(firestoreData),
    { maxResults }
  );

  const fallbackTimer = setTimeout(() => {
    if (!delivered) deliver([]);
  }, 4000);
  const availabilityTimer = setInterval(() => {
    if (latestFirestoreData.some((listing) => listing.availability === "booked")) {
      deliver(latestFirestoreData);
    }
  }, 60000);

  return () => {
    clearTimeout(fallbackTimer);
    clearInterval(availabilityTimer);
    unsub();
  };
}

/**
 * Real-time current user's listings only.
 */
export function subscribeToMyLiveListings(uid, callback) {
  if (!uid) {
    callback([]);
    return () => {};
  }
  return subscribeToUserListings(uid, (data) => {
    callback((data || []).map((l, i) => safeEnrichListing({ ...l, isLive: true }, i)));
  });
}
