/**
 * algorithms/searchRanking.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Search Accuracy & Relevance Ranking
 *
 * Two algorithms live here:
 *
 * 1. FUZZY SEARCH (Levenshtein-based)
 *    Catches typos in user queries ("Kathmadnu" → "Kathmandu").
 *    Time Complexity : O(m × n)  where m, n = string lengths
 *
 * 2. TF-IDF-STYLE RELEVANCE SCORING
 *    Ranks search results so the most relevant listing appears first.
 *    Fields are weighted: title > suburb > city > description > tags.
 *    Time Complexity : O(n × f) where n = listings, f = fields
 *
 * Why these?
 *  • Simple string `.includes()` fails on typos — a flat in "Thamel" won't
 *    show if the user types "Tamel". Levenshtein fixes that.
 *  • All matching listings should be sorted by relevance, not just creation
 *    date. TF-IDF weights give a score the sort can use.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ─── Levenshtein Edit-Distance ────────────────────────────────────────────────

/**
 * Compute the Levenshtein edit distance between two strings.
 * Uses a space-optimised two-row DP approach.
 *
 * @param {string} a
 * @param {string} b
 * @returns {number} Minimum edit distance (0 = identical)
 */
export function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  let curr = new Array(n + 1);

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        curr[j - 1] + 1,        // insertion
        prev[j] + 1,             // deletion
        prev[j - 1] + cost       // substitution
      );
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

/**
 * Fuzzy-match: returns true if the query is "close enough" to the target.
 * Tolerance scales with query length so short words are strict.
 *
 * @param {string} query  - User input word
 * @param {string} target - Field value word
 * @returns {boolean}
 */
export function fuzzyMatch(query, target) {
  const q = query.toLowerCase().trim();
  const t = target.toLowerCase().trim();
  if (t.includes(q)) return true;                          // exact substring → pass
  const tolerance = q.length <= 3 ? 0 : q.length <= 6 ? 1 : 2;
  return levenshtein(q, t) <= tolerance;
}

// ─── Relevance Scoring ────────────────────────────────────────────────────────

const FIELD_WEIGHTS = {
  title:       10,
  district:     9,
  suburb:       8,
  address:      7,
  city:         6,
  furnishing:   3,
  tag:          4,
  description:  2,
};

function fieldMatchesWord(value, word) {
  const text = String(value ?? "").toLowerCase();
  if (!text) return false;
  if (fuzzyMatch(word, text)) return true;
  return text
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1)
    .some((token) => fuzzyMatch(word, token));
}

/**
 * Score a single listing against a query string.
 * Higher score = more relevant.
 *
 * @param {Object} listing - Listing document
 * @param {string} query   - User's search query
 * @returns {number}
 */
export function scoreListingRelevance(listing, query) {
  if (!query || !query.trim()) return 1; // no query → neutral score
  const words = query.trim().toLowerCase().split(/\s+/);
  let total = 0;

  for (const [field, weight] of Object.entries(FIELD_WEIGHTS)) {
    const value = String(listing[field] ?? "").toLowerCase();
    for (const word of words) {
      if (value.includes(word)) {
        total += weight * 2;
      } else if (fieldMatchesWord(value, word)) {
        total += weight;
      }
    }
  }

  // Recency bonus: newer listings score slightly higher when relevance is equal
  if (listing.createdAt?.seconds) {
    const ageHours = (Date.now() / 1000 - listing.createdAt.seconds) / 3600;
    total += Math.max(0, 1 - ageHours / (24 * 30)); // fades over 30 days
  }

  return total;
}

/**
 * Filter and rank listings against a user query.
 * A listing is included if any field fuzzy-matches at least one query word.
 *
 * @param {Array}  listings
 * @param {string} query
 * @returns {Array} Filtered + sorted listings with `.relevanceScore` attached
 */
export function searchAndRank(listings, query) {
  if (!query || !query.trim()) return listings; // nothing to filter

  const words = query.trim().toLowerCase().split(/\s+/);

  const scored = listings
    .map((l) => ({ ...l, relevanceScore: scoreListingRelevance(l, query) }))
    .filter((l) => {
      // Include if at least one field matches at least one query word
      return words.some((word) =>
        Object.keys(FIELD_WEIGHTS).some((field) => fieldMatchesWord(l[field], word))
      );
    });

  return scored.sort((a, b) => b.relevanceScore - a.relevanceScore);
}

/**
 * Measure search accuracy: what fraction of "expected" listing IDs
 * appear in the actual results? Used in Testing & Documentation.
 *
 * @param {string[]} resultIds   - IDs returned by searchAndRank
 * @param {string[]} expectedIds - IDs that should appear
 * @returns {{ precision: number, recall: number, f1: number }}
 */
export function measureSearchAccuracy(resultIds, expectedIds) {
  const resultSet  = new Set(resultIds);
  const expectedSet = new Set(expectedIds);

  const truePositives = [...resultSet].filter((id) => expectedSet.has(id)).length;
  const precision = resultIds.length > 0 ? truePositives / resultIds.length : 0;
  const recall    = expectedIds.length > 0 ? truePositives / expectedIds.length : 0;
  const f1        = precision + recall > 0
    ? (2 * precision * recall) / (precision + recall)
    : 0;

  return {
    precision: +precision.toFixed(3),
    recall:    +recall.toFixed(3),
    f1:        +f1.toFixed(3),
  };
}
