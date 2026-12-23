/**
 * ml/recommendationEngine.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Hybrid Recommendation Engine
 *
 * Combines two strategies:
 *
 * 1. CONTENT-BASED FILTERING
 *    Score each listing against the user's saved listings using cosine
 *    similarity on feature vectors.
 *    Time Complexity: O(n × f)
 *
 * 2. COLLABORATIVE-LIKE FILTERING
 *    Use tag co-occurrence — "users who liked A also liked B" — derived
 *    purely from the saved-listing corpus (no external user data needed).
 *    Time Complexity: O(s² + n) where s = saved count
 *
 * OOP Design:
 *   `RecommendationEngine` class keeps state across renders via a React ref.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ─── Feature Vector Builder ───────────────────────────────────────────────────

const ALL_TYPES = ["House", "Villa", "Flat", "Apartment", "Private Room", "Entire Flat"];
const COMMON_TAGS = ["furnished", "parking", "pet", "wifi", "bills included", "garden", "ensuite"];

/**
 * Build a normalised feature vector for a listing.
 * [priceNorm, roomsNorm, ...typeOneHot, ...tagBooleans]
 *
 * @param {Object} listing
 * @param {number} maxPrice
 * @param {number} maxRooms
 * @returns {number[]}
 */
function buildVector(listing, maxPrice, maxRooms) {
  const priceNorm = maxPrice > 0 ? (Number(listing.price) || 0) / maxPrice : 0;
  const roomsNorm = maxRooms > 0 ? (Number(listing.rooms) || 0) / maxRooms : 0;
  const typeVec   = ALL_TYPES.map((t) => (t === listing.type ? 1 : 0));
  const tagStr    = (listing.tag ?? "").toLowerCase();
  const tagVec    = COMMON_TAGS.map((tag) => (tagStr.includes(tag) ? 1 : 0));
  return [priceNorm, roomsNorm, ...typeVec, ...tagVec];
}

// ─── Cosine Similarity ────────────────────────────────────────────────────────

function cosineSimilarity(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot   += a[i] * b[i];
    normA += a[i] ** 2;
    normB += b[i] ** 2;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

// ─── OOP: Recommendation Engine ───────────────────────────────────────────────

export class RecommendationEngine {
  constructor() {
    this.savedListings = [];
    this.allListings   = [];
    this.maxPrice      = 1;
    this.maxRooms      = 1;
  }

  /**
   * Load current corpus into the engine.
   * @param {Object[]} allListings
   * @param {Object[]} savedListings - The listings the user has bookmarked
   */
  load(allListings, savedListings) {
    this.allListings   = allListings;
    this.savedListings = savedListings;
    this.maxPrice = Math.max(1, ...allListings.map((l) => Number(l.price) || 0));
    this.maxRooms = Math.max(1, ...allListings.map((l) => Number(l.rooms) || 0));
  }

  // ── Content-based ──

  #contentScore(listing) {
    if (this.savedListings.length === 0) return 0;
    const vec = buildVector(listing, this.maxPrice, this.maxRooms);
    const sims = this.savedListings.map((s) => {
      const sv = buildVector(s, this.maxPrice, this.maxRooms);
      return cosineSimilarity(vec, sv);
    });
    return sims.reduce((a, b) => a + b, 0) / sims.length; // avg similarity
  }

  // ── Collaborative-like (tag co-occurrence) ──

  #buildTagProfile() {
    const profile = {};
    for (const listing of this.savedListings) {
      const tags = (listing.tag ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
      for (const tag of tags) {
        profile[tag] = (profile[tag] ?? 0) + 1;
      }
    }
    return profile;
  }

  #collaborativeScore(listing, tagProfile) {
    if (Object.keys(tagProfile).length === 0) return 0;
    const tags = (listing.tag ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
    const score = tags.reduce((s, tag) => s + (tagProfile[tag] ?? 0), 0);
    const maxCount = Math.max(1, ...Object.values(tagProfile));
    return score / (tags.length * maxCount || 1);
  }

  /**
   * Get recommended listings, ranked by hybrid score.
   * Excludes already-saved listings.
   *
   * @param {number} [topN=10]          - Max results
   * @param {number} [contentWeight=0.6] - Weight for content-based score
   * @returns {Array} Listings with `.recommendScore` and `.recommendReason`
   */
  /**
   * Listings similar to one property (detail page), using the same cosine vectors.
   */
  similarTo(target, topN = 4) {
    if (!target) return [];
    const targetVec = buildVector(target, this.maxPrice, this.maxRooms);
    return this.allListings
      .filter((l) => l.id !== target.id)
      .map((l) => ({
        ...l,
        recommendScore: +cosineSimilarity(
          targetVec,
          buildVector(l, this.maxPrice, this.maxRooms)
        ).toFixed(3),
      }))
      .sort((a, b) => b.recommendScore - a.recommendScore)
      .slice(0, topN);
  }

  recommend(topN = 10, contentWeight = 0.6, preferences = null) {
    const collaborativeWeight = 1 - contentWeight;
    const savedIds  = new Set(this.savedListings.map((l) => l.id));
    const tagProfile = this.#buildTagProfile();

    const scored = this.allListings
      .filter((l) => !savedIds.has(l.id))
      .map((l) => {
        const cScore = this.#contentScore(l);
        const colScore = this.#collaborativeScore(l, tagProfile);
        let hybrid = contentWeight * cScore + collaborativeWeight * colScore;
        if (preferences?.maxPrice && Number(l.price) > Number(preferences.maxPrice)) hybrid *= 0.35;
        if (preferences?.type && preferences.type !== "Any" && l.type === preferences.type) hybrid += 0.15;
        if (preferences?.district && (l.district === preferences.district || l.city === preferences.district)) {
          hybrid += 0.12;
        }

        // Human-readable reason
        let reason = "Popular in your area";
        if (cScore > 0.7)    reason = "Very similar to your saved listings";
        else if (cScore > 0.4) reason = "Matches your preferences";
        else if (colScore > 0.5) reason = "Features you tend to like";

        return { ...l, recommendScore: +hybrid.toFixed(3), recommendReason: reason };
      })
      .sort((a, b) => b.recommendScore - a.recommendScore);

    return scored.slice(0, topN);
  }

  /**
   * Cold-start fallback: return popular listings when user has no saves.
   * "Popularity" = recency × completeness of the listing profile.
   * @param {number} [topN=5]
   * @returns {Array}
   */
  popularFallback(topN = 5) {
    return [...this.allListings]
      .map((l) => {
        const completeness =
          [l.title, l.address ?? l.suburb, l.city, l.price, l.rooms, l.image, l.latitude]
            .filter(Boolean).length / 7;
        const ageScore = l.createdAt?.seconds
          ? Math.exp(-((Date.now() / 1000 - l.createdAt.seconds) / (86400 * 14)))
          : 0.5;
        return { ...l, popularityScore: +(completeness * ageScore).toFixed(3) };
      })
      .sort((a, b) => b.popularityScore - a.popularityScore)
      .slice(0, topN);
  }
}
