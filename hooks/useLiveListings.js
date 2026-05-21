import { useEffect, useState } from "react";
import { subscribeToLiveListings } from "../services/liveListingsService";

/**
 * Shared hook — listings refresh automatically when Firestore changes.
 */
export function useLiveListings(options = {}) {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = subscribeToLiveListings((data) => {
      setListings(data);
      setLoading(false);
    }, options);
    return unsub;
  }, [options.maxResults, options.includeSamples]);

  return { listings, loading, liveCount: listings.filter((l) => l.isLive).length };
}
