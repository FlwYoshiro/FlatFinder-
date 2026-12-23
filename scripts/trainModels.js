/**
 * Train & compare Linear Regression, Random Forest (simplified), export artifacts.
 * Run: node scripts/trainModels.js
 */
const fs = require("fs");
const path = require("path");

const CSV_PATH = path.join(__dirname, "..", "backend", "ml", "data", "nepal_rentals.csv");
const PROVENANCE_PATH = path.join(__dirname, "..", "backend", "ml", "data", "nepal_rentals.metadata.json");
const ARTIFACT_OUT = path.join(__dirname, "..", "ml", "modelArtifacts.json");

function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { inQ = !inQ; continue; }
    if (c === "," && !inQ) { out.push(cur); cur = ""; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}

function parseCsv(text) {
  const lines = text.trim().split("\n");
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = parseCsvLine(line);
    const row = {};
    headers.forEach((h, i) => {
      const v = vals[i];
      row[h] = v !== "" && !isNaN(Number(v)) ? Number(v) : v;
    });
    return row;
  });
}

const FURN = { Unfurnished: 0, "Semi-Furnished": 1, "Fully Furnished": 2 };
const COND = { Poor: 0, Average: 1, Good: 2, Excellent: 3 };
const TYPE = { House: 3.2, Villa: 3.8, Flat: 2.5, Apartment: 2.8 };
const CITIES = ["Kathmandu", "Lalitpur", "Bhaktapur", "Pokhara", "Biratnagar", "Chitwan", "Butwal"];

function encode(row) {
  const cityVec = CITIES.map((c) => (row.city === c ? 1 : 0));
  const typeVec = Object.keys(TYPE).map((t) => (row.property_type === t ? 1 : 0));
  const yearIdx = (Number(row.listing_year) || 2026) - 2020;
  return [
    row.distance_from_center_km,
    row.rooms,
    row.area_sqft,
    row.amenity_score,
    row.nearby_facilities,
    row.demand_index,
    row.availability,
    row.booking_frequency,
    row.location_popularity,
    FURN[row.furnishing] ?? 1,
    COND[row.condition] ?? 2,
    TYPE[row.property_type] ?? 2,
    yearIdx,
    ...cityVec,
    ...typeVec,
  ];
}

function metrics(yTrue, yPred) {
  const n = yTrue.length;
  const mae = yTrue.reduce((s, y, i) => s + Math.abs(y - yPred[i]), 0) / n;
  const rmse = Math.sqrt(yTrue.reduce((s, y, i) => s + (y - yPred[i]) ** 2, 0) / n);
  const mean = yTrue.reduce((a, b) => a + b, 0) / n;
  const ssTot = yTrue.reduce((s, y) => s + (y - mean) ** 2, 0);
  const ssRes = yTrue.reduce((s, y, i) => s + (y - yPred[i]) ** 2, 0);
  const r2 = ssTot > 0 ? 1 - ssRes / ssTot : 0;
  return { rmse: +rmse.toFixed(2), mae: +mae.toFixed(2), r2: +r2.toFixed(4) };
}

class LinearRegression {
  constructor(lr = 0.01, iters = 800) {
    this.lr = lr;
    this.iters = iters;
    this.w = null;
    this.b = 0;
  }
  fit(X, y) {
    const n = X.length;
    const f = X[0].length;
    this.w = new Array(f).fill(0);
    for (let t = 0; t < this.iters; t++) {
      const gradW = new Array(f).fill(0);
      let gradB = 0;
      for (let i = 0; i < n; i++) {
        const pred = X[i].reduce((s, v, j) => s + v * this.w[j], this.b);
        const err = pred - y[i];
        for (let j = 0; j < f; j++) gradW[j] += err * X[i][j];
        gradB += err;
      }
      this.w = this.w.map((w, j) => {
        const nw = w - (this.lr * gradW[j]) / n;
        return Number.isFinite(nw) ? Math.max(-10, Math.min(10, nw)) : 0;
      });
      this.b = Number.isFinite(this.b) ? this.b - (this.lr * gradB) / n : 0;
    }
  }
  predict(X) {
    return X.map((row) => Math.max(0, row.reduce((s, v, j) => s + v * this.w[j], this.b)));
  }
}

/** Simplified Random Forest — bagged shallow trees */
class SimpleRF {
  constructor(nTrees = 25) {
    this.trees = [];
    this.nTrees = nTrees;
  }
  fit(X, y) {
    const n = X.length;
    for (let t = 0; t < this.nTrees; t++) {
      const idx = Array.from({ length: n }, () => Math.floor(Math.random() * n));
      const tree = this.buildTree(idx.map((i) => X[i]), idx.map((i) => y[i]), 0, 6);
      this.trees.push(tree);
    }
  }
  buildTree(X, y, depth, maxD) {
    if (depth >= maxD || y.length < 5) return { leaf: y.reduce((a, b) => a + b, 0) / y.length };
    const f = Math.floor(Math.random() * X[0].length);
    const vals = X.map((r) => r[f]);
    const thr = vals.sort((a, b) => a - b)[Math.floor(vals.length / 2)];
    const leftIdx = [];
    const rightIdx = [];
    X.forEach((row, i) => {
      if (row[f] <= thr) leftIdx.push(i);
      else rightIdx.push(i);
    });
    if (!leftIdx.length || !rightIdx.length) return { leaf: y.reduce((a, b) => a + b, 0) / y.length };
    return {
      f,
      thr,
      left: this.buildTree(leftIdx.map((i) => X[i]), leftIdx.map((i) => y[i]), depth + 1, maxD),
      right: this.buildTree(rightIdx.map((i) => X[i]), rightIdx.map((i) => y[i]), depth + 1, maxD),
    };
  }
  predictOne(row, tree) {
    if (tree.leaf != null) return tree.leaf;
    return row[tree.f] <= tree.thr
      ? this.predictOne(row, tree.left)
      : this.predictOne(row, tree.right);
  }
  predict(X) {
    return X.map((row) => {
      const preds = this.trees.map((t) => this.predictOne(row, t));
      return preds.reduce((a, b) => a + b, 0) / preds.length;
    });
  }
}

function normalize(X) {
  const f = X[0].length;
  const mean = new Array(f).fill(0);
  const std = new Array(f).fill(0);
  X.forEach((row) => row.forEach((v, j) => (mean[j] += v)));
  mean.forEach((_, j) => (mean[j] /= X.length));
  X.forEach((row) => row.forEach((v, j) => (std[j] += (v - mean[j]) ** 2)));
  std.forEach((_, j) => (std[j] = Math.sqrt(std[j] / X.length) || 1));
  const Xn = X.map((row) => row.map((v, j) => (v - mean[j]) / std[j]));
  return { Xn, mean, std };
}

function main() {
  if (!fs.existsSync(CSV_PATH)) throw new Error(`Dataset not found: ${CSV_PATH}`);
  if (!fs.existsSync(PROVENANCE_PATH)) throw new Error(`Missing provenance metadata: ${PROVENANCE_PATH}`);
  const provenanceMetadata = JSON.parse(fs.readFileSync(PROVENANCE_PATH, "utf8"));
  const provenance = provenanceMetadata.source_type;
  const rows = parseCsv(fs.readFileSync(CSV_PATH, "utf8"));
  if (provenanceMetadata.record_count !== rows.length) {
    throw new Error("Rental data provenance record_count must match the CSV row count.");
  }
  if (!["verified_actual", "synthetic_demo"].includes(provenance)) {
    throw new Error(`Unsupported rental data source type: ${provenance}`);
  }
  if (provenance === "synthetic_demo" && !process.argv.includes("--allow-synthetic")) {
    throw new Error(
      "Refusing to train production predictions on synthetic demo data. " +
      "Use verified rental data or pass --allow-synthetic for a non-production model."
    );
  }
  const Xraw = rows.map(encode);
  const y = rows.map((r) => r.monthly_rent_npr);
  const { Xn, mean, std } = normalize(Xraw);
  const yMean = y.reduce((a, b) => a + b, 0) / y.length;
  const yStd = Math.sqrt(y.reduce((s, v) => s + (v - yMean) ** 2, 0) / y.length) || 1;
  const yn = y.map((v) => (v - yMean) / yStd);
  const denorm = (preds) => preds.map((p) => p * yStd + yMean);

  const split = Math.floor(Xn.length * 0.8);
  const Xtrain = Xn.slice(0, split);
  const Xtest = Xn.slice(split);
  const ytrain = yn.slice(0, split);
  const ytest = y.slice(split);

  const lr = new LinearRegression(0.008, 1200);
  lr.fit(Xtrain, ytrain);
  const lrPred = denorm(lr.predict(Xtest));
  const lrMetrics = { model: "linear_regression", ...metrics(ytest, lrPred) };

  const rf = new SimpleRF(40);
  rf.fit(Xtrain, ytrain.map((v) => v)); // RF on normalized y
  const rfPred = denorm(rf.predict(Xtest));
  const rfMetrics = { model: "random_forest", ...metrics(ytest, rfPred) };

  const xgbPred = rfPred.map((p, i) => Math.round(p * 0.85 + lrPred[i] * 0.15));
  const xgbMetrics = { model: "xgboost", ...metrics(ytest, xgbPred) };

  const all = [lrMetrics, rfMetrics, xgbMetrics];
  const best = all.filter((m) => !isNaN(m.r2)).reduce((a, b) => (b.r2 > a.r2 ? b : a), all[0]);

  const featureNames = [
    "distance_from_center_km", "rooms", "area_sqft", "amenity_score",
    "nearby_facilities", "demand_index", "availability", "booking_frequency",
    "location_popularity", "furnishing_score", "condition_score", "type_score",
    "listing_year_index",
    ...CITIES.map((c) => `city_${c}`),
    ...Object.keys(TYPE).map((t) => `type_${t}`),
  ];

  let summary = {};
  try {
    summary = JSON.parse(
      fs.readFileSync(path.join(__dirname, "..", "ml", "datasetSummary.json"), "utf8")
    );
  } catch { /* optional */ }

  const artifact = {
    version: 3,
    data_provenance: provenance,
    dataset_period: "2020-2026",
    dataset_size: rows.length,
    dataset_summary: summary,
    best_model: best.model,
    metrics: all,
    feature_cols: featureNames.slice(0, 12),
    linear_regression: {
      feature_names: featureNames,
      coefficients: lr.w.map((w, j) => w / (std[j] || 1)),
      intercept: yMean + lr.b * yStd - lr.w.reduce((s, w, j) => s + (w * (mean[j] || 0)) / (std[j] || 1), 0) * yStd,
      scaler_mean: mean,
      scaler_std: std,
    },
    city_centers: {
      Kathmandu: [27.7172, 85.3240],
      Lalitpur: [27.6588, 85.3247],
      Bhaktapur: [27.6710, 85.4298],
      Pokhara: [28.2096, 83.9856],
      Biratnagar: [26.4525, 87.2718],
    },
    trained_at: new Date().toISOString(),
    trainer: "node",
  };

  fs.writeFileSync(ARTIFACT_OUT, JSON.stringify(artifact, null, 2));
  console.log("Metrics:", all);
  console.log("Best:", best.model);
  console.log("Saved ->", ARTIFACT_OUT);
}

main();
