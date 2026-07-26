/**
 * ml/pricePrediction.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Machine Learning — Price Prediction Model
 *
 * Algorithm : Multivariate Linear Regression (gradient descent, pure JS)
 * Why?       Features (rooms, type, , distance from centre) have a
 *            roughly linear relationship with rent in most cities.
 *            No external library needed — keeps the bundle size small.
 *
 * OOP Design : `PricePredictor` class encapsulates:
 *   – feature engineering
 *   – model training (fit)
 *   – prediction (predict)
 *   – accuracy measurement (evaluate)
 *
 * Time Complexity : Training O(i × n × f), Prediction O(f)
 *                   where i = iterations, n = samples, f = features
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ─── OOP: Feature Engineering Helper ─────────────────────────────────────────

class FeatureEncoder {
  /** One-hot encode the listing type. */
  static encodeType(type) {
    const types = ["Private Room", "Shared Room", "Entire Flat", "Studio", "Bedsit"];
    return types.map((t) => (t === type ? 1 : 0));
  }

  /**
   * Encode a listing into a numeric feature vector.
   * [rooms, ...typeOneHot, hasParking, hasPets, hasFurnished, distFromCentre]
   *
   * @param {Object} listing
   * @param {number} [centreLat] - City centre latitude for distance feature
   * @param {number} [centreLng]
   * @returns {number[]}
   */
  static encode(listing, centreLat = null, centreLng = null) {
    const rooms = Number(listing.rooms) || 1;
    const typeVec = FeatureEncoder.encodeType(listing.type ?? "");
    const tags = (listing.tag ?? "").toLowerCase();
    const hasParking   = tags.includes("parking") ? 1 : 0;
    const hasPets      = tags.includes("pet") ? 1 : 0;
    const hasFurnished = tags.includes("furnished") ? 1 : 0;

    let distFromCentre = 0;
    if (centreLat && centreLng && listing.latitude && listing.longitude) {
      // Inline haversine (avoid circular import)
      const toRad = (d) => (d * Math.PI) / 180;
      const dLat = toRad(listing.latitude - centreLat);
      const dLng = toRad(listing.longitude - centreLng);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(centreLat)) * Math.cos(toRad(listing.latitude)) * Math.sin(dLng / 2) ** 2;
      distFromCentre = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    return [rooms, ...typeVec, hasParking, hasPets, hasFurnished, distFromCentre];
  }
}

// ─── OOP: Linear Regression Model ────────────────────────────────────────────

export class PricePredictor {
  /**
   * @param {Object} options
   * @param {number} options.learningRate    - Gradient descent step size (default 0.01)
   * @param {number} options.iterations      - Training iterations (default 1000)
   * @param {number} [options.centreLat]     - City centre for distance feature
   * @param {number} [options.centreLng]
   */
  constructor({ learningRate = 0.01, iterations = 1000, centreLat = null, centreLng = null } = {}) {
    this.lr         = learningRate;
    this.iterations = iterations;
    this.centreLat  = centreLat;
    this.centreLng  = centreLng;
    this.weights    = null;   // set after fit()
    this.bias       = 0;
    this.featureMean  = null; // for normalisation
    this.featureStd   = null;
    this.targetMean   = 0;
    this.targetStd    = 1;
    this.trained      = false;
    this.trainLoss    = [];   // loss history for the UI chart
  }

  // ── Private helpers ──

  #encode(listing) {
    return FeatureEncoder.encode(listing, this.centreLat, this.centreLng);
  }

  #normalize(X, mean, std) {
    return X.map((row) =>
      row.map((v, j) => (std[j] > 0 ? (v - mean[j]) / std[j] : 0))
    );
  }

  #computeMeanStd(X) {
    const n = X.length;
    const f = X[0].length;
    const mean = new Array(f).fill(0);
    const std  = new Array(f).fill(0);
    for (const row of X) row.forEach((v, j) => (mean[j] += v));
    mean.forEach((_, j) => (mean[j] /= n));
    for (const row of X) row.forEach((v, j) => (std[j] += (v - mean[j]) ** 2));
    std.forEach((_, j) => (std[j] = Math.sqrt(std[j] / n) || 1));
    return { mean, std };
  }

  #dot(row, w) {
    return row.reduce((s, v, i) => s + v * w[i], 0) + this.bias;
  }

  #mse(predictions, targets) {
    return predictions.reduce((s, p, i) => s + (p - targets[i]) ** 2, 0) / predictions.length;
  }

  // ── Public API ──

  /**
   * Train the model on an array of listing objects that have `.price`.
   * @param {Object[]} listings
   */
  fit(listings) {
    const valid = listings.filter((l) => l.price != null && !isNaN(Number(l.price)));
    if (valid.length < 3) {
      console.warn("[PricePredictor] Not enough training samples (need ≥ 3).");
      return this;
    }

    let X = valid.map((l) => this.#encode(l));
    let y = valid.map((l) => Number(l.price));

    // Normalise features
    const { mean, std } = this.#computeMeanStd(X);
    this.featureMean = mean;
    this.featureStd  = std;
    X = this.#normalize(X, mean, std);

    // Normalise target
    this.targetMean = y.reduce((s, v) => s + v, 0) / y.length;
    const yVar = y.reduce((s, v) => s + (v - this.targetMean) ** 2, 0) / y.length;
    this.targetStd = Math.sqrt(yVar) || 1;
    y = y.map((v) => (v - this.targetMean) / this.targetStd);

    // Initialise weights
    const f = X[0].length;
    this.weights = new Array(f).fill(0);
    this.bias    = 0;
    this.trainLoss = [];

    // Gradient descent
    const n = X.length;
    for (let iter = 0; iter < this.iterations; iter++) {
      const preds = X.map((row) => this.#dot(row, this.weights));
      const errors = preds.map((p, i) => p - y[i]);

      const loss = this.#mse(preds, y);
      this.trainLoss.push(loss);

      // Update weights
      const dW = new Array(f).fill(0);
      let dB = 0;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < f; j++) dW[j] += errors[i] * X[i][j];
        dB += errors[i];
      }
      this.weights = this.weights.map((w, j) => w - (this.lr * dW[j]) / n);
      this.bias -= (this.lr * dB) / n;
    }

    this.trained = true;
    return this;
  }

  /**
   * Predict the expected weekly rent for a given listing.
   * @param {Object} listing
   * @returns {number|null} Predicted price (original scale) or null if untrained
   */
  predict(listing) {
    if (!this.trained) return null;
    const raw = FeatureEncoder.encode(listing, this.centreLat, this.centreLng);
    const norm = raw.map((v, j) =>
      this.featureStd[j] > 0 ? (v - this.featureMean[j]) / this.featureStd[j] : 0
    );
    const normPred = this.#dot(norm, this.weights);
    return Math.max(0, normPred * this.targetStd + this.targetMean);
  }

  /**
   * Evaluate model accuracy on a test set.
   * @param {Object[]} testListings - Listings with known `.price`
   * @returns {{ mae: number, rmse: number, r2: number, sampleSize: number }}
   */
  evaluate(testListings) {
    const valid = testListings.filter((l) => l.price != null && this.predict(l) !== null);
    if (valid.length === 0) return { mae: null, rmse: null, r2: null, sampleSize: 0 };

    const actuals  = valid.map((l) => Number(l.price));
    const preds    = valid.map((l) => this.predict(l));
    const meanAct  = actuals.reduce((s, v) => s + v, 0) / actuals.length;

    const ssTot = actuals.reduce((s, v) => s + (v - meanAct) ** 2, 0);
    const ssRes = actuals.reduce((s, v, i) => s + (v - preds[i]) ** 2, 0);
    const mae   = actuals.reduce((s, v, i) => s + Math.abs(v - preds[i]), 0) / actuals.length;
    const rmse  = Math.sqrt(ssRes / actuals.length);
    const r2    = ssTot > 0 ? 1 - ssRes / ssTot : 0;

    return {
      mae:        +mae.toFixed(2),
      rmse:       +rmse.toFixed(2),
      r2:         +r2.toFixed(3),
      sampleSize: valid.length,
    };
  }

  /**
   * Describe whether a listing's price is a "good deal" compared to prediction.
   * @param {Object} listing
   * @returns {{ label: string, diffPercent: number, predicted: number }}
   */
  dealScore(listing) {
    const predicted = this.predict(listing);
    if (predicted === null) return null;
    const actual = Number(listing.price);
    const diffPercent = ((actual - predicted) / predicted) * 100;
    let label = "Fair price";
    if (diffPercent < -15) label = "Great deal 🟢";
    else if (diffPercent < -5) label = "Good value 🟡";
    else if (diffPercent > 15) label = "Above market 🔴";
    return { label, diffPercent: +diffPercent.toFixed(1), predicted: +predicted.toFixed(0) };
  }
}
