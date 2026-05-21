/**
 * Rebuild ml/datasetSummary.json from backend/ml/data/nepal_rentals.csv (no row regeneration).
 * Run: node scripts/buildDatasetSummary.js
 */
const fs = require("fs");
const path = require("path");

const CSV_PATH = path.join(__dirname, "..", "backend", "ml", "data", "nepal_rentals.csv");
const OUT_PATH = path.join(__dirname, "..", "ml", "datasetSummary.json");

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(",");
  return lines.slice(1).map((line) => {
    const parts = line.split(",");
    const row = {};
    headers.forEach((h, i) => {
      row[h.trim()] = parts[i]?.trim();
    });
    return row;
  });
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function aggregate(rows, keyFn, rentKey, rent2026Key) {
  const map = {};
  rows.forEach((r) => {
    const key = keyFn(r);
    if (!key) return;
    if (!map[key]) map[key] = { count: 0, total: 0, total2026: 0 };
    map[key].count += 1;
    map[key].total += num(r[rentKey]);
    if (rent2026Key && r[rent2026Key]) map[key].total2026 += num(r[rent2026Key]);
  });
  return Object.entries(map)
    .map(([name, v]) => ({
      name,
      count: v.count,
      avg_rent_npr: Math.round(v.total / v.count),
      avg_rent_2026_npr: rent2026Key && v.total2026
        ? Math.round(v.total2026 / v.count)
        : Math.round(v.total / v.count),
    }))
    .sort((a, b) => b.avg_rent_2026_npr - a.avg_rent_2026_npr);
}

const csv = fs.readFileSync(CSV_PATH, "utf8");
const rows = parseCsv(csv);

const rents = rows.map((r) => num(r.monthly_rent_npr)).filter((x) => x > 0);
const rents2026 = rows.map((r) => num(r.monthly_rent_2026_npr)).filter((x) => x > 0);
rents.sort((a, b) => a - b);
rents2026.sort((a, b) => a - b);

const byYear = {};
rows.forEach((r) => {
  const y = num(r.listing_year);
  if (!byYear[y]) byYear[y] = { count: 0, total: 0, total2026: 0 };
  byYear[y].count += 1;
  byYear[y].total += num(r.monthly_rent_npr);
  byYear[y].total2026 += num(r.monthly_rent_2026_npr);
});

const summary = {
  period: "2020–2026",
  total_listings: rows.length,
  avg_rent_npr: Math.round(rents.reduce((a, b) => a + b, 0) / rents.length),
  avg_rent_2026_npr: Math.round(rents2026.reduce((a, b) => a + b, 0) / rents2026.length),
  median_rent_npr: rents[Math.floor(rents.length / 2)],
  median_rent_2026_npr: rents2026[Math.floor(rents2026.length / 2)],
  min_rent_npr: rents[0],
  max_rent_npr: rents[rents.length - 1],
  annual_inflation_rate: 0.065,
  rent_by_year: Object.entries(byYear)
    .map(([year, v]) => ({
      year: Number(year),
      count: v.count,
      avg_rent_npr: Math.round(v.total / v.count),
    }))
    .sort((a, b) => a.year - b.year),
  rent_trend_2026: Object.entries(byYear)
    .map(([year, v]) => ({
      year: Number(year),
      count: v.count,
      avg_rent_npr: Math.round(v.total2026 / v.count),
    }))
    .sort((a, b) => a.year - b.year),
  rent_by_type: aggregate(
    rows,
    (r) => r.property_type,
    "monthly_rent_npr",
    "monthly_rent_2026_npr"
  ).map((x) => ({
    property_type: x.name,
    count: x.count,
    avg_rent_npr: x.avg_rent_npr,
    avg_rent_2026_npr: x.avg_rent_2026_npr,
  })),
  rent_by_city: aggregate(
    rows,
    (r) => r.city,
    "monthly_rent_npr",
    "monthly_rent_2026_npr"
  ).map((x) => ({
    city: x.name,
    count: x.count,
    avg_rent_npr: x.avg_rent_npr,
    avg_rent_2026_npr: x.avg_rent_2026_npr,
  })),
  generated_at: new Date().toISOString(),
  source_file: "backend/ml/data/nepal_rentals.csv",
};

fs.writeFileSync(OUT_PATH, JSON.stringify(summary, null, 2));
console.log(`Built summary: ${rows.length} rows`);
console.log(`  Avg historical: Rs.${summary.avg_rent_npr}`);
console.log(`  Avg 2026-equiv: Rs.${summary.avg_rent_2026_npr}`);
console.log(`  -> ${OUT_PATH}`);
