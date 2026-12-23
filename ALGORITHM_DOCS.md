# FlatSync — Algorithm & ML Enhancement Documentation

## 1. System Analysis

### Problem Statement
The original FlatSync app was a basic flat-finding app with:
- Simple string `.includes()` search (fails on typos)
- No location-awareness (no nearest flat feature)
- No price intelligence
- No personalised recommendations

### Identified Gaps
| Gap | Impact |
|-----|--------|
| Typo-sensitive search | Users miss listings if they misspell suburb names |
| No proximity sort | Users can't find the nearest available flat |
| No price benchmarking | Users can't tell if a price is fair |
| No recommendations | No engagement feature to surface relevant listings |

---

## 2. Design & Implementation

### Architecture Overview

```
FlatSync/
├── algorithms/
│   ├── haversine.js          ← Proximity (distance) algorithms
│   └── searchRanking.js      ← Fuzzy search + relevance scoring
├── ml/
│   ├── pricePrediction.js    ← ML: Linear Regression price model (OOP)
│   └── recommendationEngine.js ← ML: Hybrid recommendation engine (OOP)
├── screens/
│   ├── HomeScreen.js         ← Enhanced: all algorithms wired in
│   └── MapsScreen.native.js  ← Enhanced: Find Nearest + radius filter
├── components/
│   └── ListingCard.js        ← Enhanced: deal badge + distance label
└── testing/
    └── algorithmTests.js     ← 20 automated tests (all passing ✅)
```

---

## 3. Algorithms — Design Rationale

### 3.1 Haversine Formula (`algorithms/haversine.js`)

**What it does:** Calculates the great-circle distance between two GPS coordinates.

**Why Haversine?**
Simple Euclidean distance (Pythagorean theorem) is wrong for geographic coordinates because Earth is a sphere — a straight-line distance in degrees is not proportional to kilometres near the poles. Haversine accounts for Earth's curvature and is the industry standard for proximity search.

**Formula:**
```
a = sin²(Δlat/2) + cos(lat1) × cos(lat2) × sin²(Δlng/2)
d = 2R × atan2(√a, √(1−a))
```

**Complexity:** O(1) per pair, O(n log n) for sort  
**Functions exported:**
- `haversineDistance(lat1, lng1, lat2, lng2)` → km
- `sortByProximity(listings, userLat, userLng, radiusKm?)` → sorted array with `.distanceKm`
- `kNearestListings(listings, userLat, userLng, k)` → top-K nearest
- `formatDistance(km)` → human-readable string

---

### 3.2 Levenshtein Edit Distance + Fuzzy Search (`algorithms/searchRanking.js`)

**What it does:** Catches typos in user search queries.

**Why Levenshtein?**
A user searching "Tamel" instead of "Thamel" would get zero results with simple string matching. Levenshtein computes the minimum number of single-character edits (insert, delete, substitute) to transform one string into another. A tolerance of 1–2 edits is applied based on query word length.

**Space-optimised DP (two-row):**
```
curr[j] = min(curr[j-1]+1, prev[j]+1, prev[j-1]+cost)
```
Complexity: O(m×n) time, O(n) space

**Relevance Scoring (TF-IDF-style):**
Each listing is scored by field match weighted:
- Title: ×10, Suburb: ×8, City: ×6, Tags: ×4, Description: ×2
- Exact match gets 2× the weight of fuzzy match
- Recency bonus decays over 30 days

---

### 3.3 Search Accuracy Measurement (`measureSearchAccuracy`)

Returns precision, recall, and F1 score to quantify how well the search system performs.

| Metric | Formula | Meaning |
|--------|---------|---------|
| Precision | TP / (TP + FP) | Of returned results, % that are relevant |
| Recall | TP / (TP + FN) | Of relevant listings, % that were found |
| F1 | 2 × P × R / (P + R) | Harmonic mean of precision & recall |

These metrics are **displayed live in the app** when a user is searching.

---

### 3.4 ML Price Predictor — Linear Regression (`ml/pricePrediction.js`)

**OOP class:** `PricePredictor`

**What it does:** Trains on listing prices to predict expected rent for any given listing, then labels listings as "Great deal", "Fair price", or "Above market."

**Feature vector:**
```
[rooms, type_Private, type_Shared, type_Entire, type_Studio, type_Bedsit,
 hasParking, hasPets, hasFurnished, distFromCentre]
```

**Training:** Gradient descent with feature normalisation (Z-score).
```
w = w − α × (1/n) × Xᵀ(Xw − y)
```

**Evaluation metrics:** MAE, RMSE, R²

**Deal labelling:**
- < −15% of predicted → "Great deal 🟢"
- −5% to −15%        → "Good value 🟡"
- > +15% of predicted → "Above market 🔴"

The owner listing form and price predictor are available from Profile. When verified
rental records are unavailable, they show an indicative monthly-rent estimate from
the parametric rent formula; synthetic model artifacts are not used as market data.
This estimate is not a property sale valuation.

---

### 3.5 Hybrid Recommendation Engine (`ml/recommendationEngine.js`)

**OOP class:** `RecommendationEngine`

**Two-strategy hybrid:**

1. **Content-Based Filtering** — cosine similarity between candidate listing vectors and the user's saved listing vectors. Finds listings similar to what the user has already liked.

2. **Collaborative-like Filtering** — tag co-occurrence profile from the user's saved listings. "You like 'furnished' + 'parking' listings → here are more."

**Final score:** `0.6 × contentScore + 0.4 × collaborativeScore`

**Cold start:** If user has no saves, uses a popularity heuristic (recency × profile completeness).

---

## 4. Result Analysis

### Test Results (20/20 passing)

```
1. Haversine Distance Algorithm
  ✅  Same point → 0 km
  ✅  Kathmandu → Pokhara (~140 km straight-line)
  ✅  London → Paris (~340 km)
  ✅  sortByProximity — nearest first
  ✅  Radius filter — excludes listings beyond radius
  ✅  Listings without lat/lng are excluded

2. Levenshtein Edit-Distance & Fuzzy Search
  ✅  Identical strings → distance 0
  ✅  Single deletion → distance 1
  ✅  Single substitution → distance 1
  ✅  Completely different → high distance
  ✅  fuzzyMatch exact substring → true
  ✅  fuzzyMatch 1 typo → true
  ✅  fuzzyMatch wildly different → false

3. Search Accuracy (Precision / Recall / F1)
  ✅  Perfect results → P=1, R=1, F1=1
  ✅  No overlap → P=0, R=0, F1=0
  ✅  Partial overlap → 0 < F1 < 1
  ✅  Empty results, non-empty expected → recall=0

4. ML Price Predictor
  ✅  Predict returns positive number for valid features
  ✅  dealScore: −20% → Great deal
  ✅  dealScore: +20% → Above market
```

---

## 5. OOP Design

Every major feature is encapsulated in a class:

| Class | File | Responsibility |
|-------|------|---------------|
| `PricePredictor` | `ml/pricePrediction.js` | Training, prediction, deal scoring |
| `FeatureEncoder` | `ml/pricePrediction.js` | Feature engineering (private to ML module) |
| `RecommendationEngine` | `ml/recommendationEngine.js` | Content + collaborative recommendations |
| `CategoryFilter` | `screens/HomeScreen.js` | UI: category chip component |
| `ProximityBar` | `screens/HomeScreen.js` | UI: near-me toggle component |
| `AccuracyBanner` | `screens/HomeScreen.js` | UI: live search metrics display |
| `RecommendationStrip` | `screens/HomeScreen.js` | UI: horizontal recommendations |

---

## 6. Running Tests

```bash
node testing/algorithmTests.js
```

Expected output: `20 passed / 20 total — All tests passed ✅`
