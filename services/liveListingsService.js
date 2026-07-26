import { getCatalogListings, safeEnrichListing } from "./catalogService";
import { sortListingsNewestFirst } from "../helpers/listingDisplay";
import { subscribeToListings, subscribeToUserListings } from "./firestoreService";

const DEFAULT_MAX = 200;

/**
 * Merge Firestore (live) + local catalog samples.
 */
export function mergeLiveAndSampleListings(firestoreListings, { includeSamples = true } = {}) {
  const live = (firestoreListings || []).map((l, i) =>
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
  const { maxResults = DEFAULT_MAX, includeSamples = true } = options;

  let delivered = false;
  const deliver = (firestoreData) => {
    try {
      callback(mergeLiveAndSampleListings(firestoreData, { includeSamples }));
      delivered = true;
    } catch (err) {
      console.warn("[subscribeToLiveListings]", err?.message);
      callback(getCatalogListings());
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

  return () => {
    clearTimeout(fallbackTimer);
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
