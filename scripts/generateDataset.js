/**
 * Nepal rental CSV (850+ rows), 2020–2026 with inflation-adjusted rents.
 * Run: node scripts/generateDataset.js
 */
const fs = require("fs");
const path = require("path");

const DATASET_START_YEAR = 2020;
const DATASET_END_YEAR = 2026;
const ANNUAL_INFLATION = 0.065;

const CITY_CENTERS = {
  Kathmandu: [27.7172, 85.3240],
  Lalitpur: [27.6588, 85.3247],
  Bhaktapur: [27.6710, 85.4298],
  Pokhara: [28.2096, 83.9856],
  Biratnagar: [26.4525, 87.2718],
  Chitwan: [27.5291, 84.3542],
  Butwal: [27.7, 83.4483],
};

const DISTRICTS = {
  Kathmandu: ["Thamel", "Balaju", "Baneshwor", "Kalanki"],
  Lalitpur: ["Patan", "Jawalakhel", "Kupondole"],
  Bhaktapur: ["Durbar Square", "Suryabinayak"],
  Pokhara: ["Lakeside", "Mahendrapul"],
  Biratnagar: ["Main Road"],
  Chitwan: ["Bharatpur", "Sauraha"],
  Butwal: ["Devinagar"],
};

const TYPES = ["House", "Villa", "Flat", "Apartment"];
const TYPE_MULT = { House: 1.25, Villa: 1.55, Flat: 1.0, Apartment: 1.12 };
const TYPE_SQFT = { House: 1200, Villa: 2200, Flat: 750, Apartment: 950 };
const CITY_BASE_2026 = {
  Kathmandu: 28000, Lalitpur: 26000, Bhaktapur: 22000,
  Pokhara: 21000, Biratnagar: 16000, Chitwan: 18000, Butwal: 15000,
};
const FURN = { Unfurnished: 0.86, "Semi-Furnished": 1, "Fully Furnished": 1.15 };
const COND = { Average: 0.92, Good: 1, Excellent: 1.14 };
const furnishing = ["Unfurnished", "Semi-Furnished", "Fully Furnished"];
const condition = ["Average", "Good", "Excellent"];

function inflationFactor(year) {
  return Math.pow(1 + ANNUAL_INFLATION, year - DATASET_START_YEAR);
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function roundRent(n) {
  return Math.round(Math.max(8000, n) / 500) * 500;
}

/** Rent at 2026 NPR levels before historical deflation. */
function computeRent2026(city, ptype, rooms, area, furn, cond, demand, avail) {
  const base = CITY_BASE_2026[city] || 14000;
  const typeMult = TYPE_MULT[ptype] || 1;
  const baselineSqft = TYPE_SQFT[ptype] || 800;
  const areaFactor = 1 + ((area - baselineSqft) / baselineSqft) * 0.45;
  const roomFactor = 1 + (rooms - 2) * 0.1 + (rooms === 1 ? -0.07 : 0);
  const noise = 0.94 + Math.random() * 0.12;
  const raw =
    base * typeMult * areaFactor * roomFactor * (FURN[furn] || 1) * (COND[cond] || 1) *
    (0.9 + demand * 0.18) * (1.02 - avail * 0.08) * noise;
  return roundRent(raw);
}

function pickListingYear() {
  const weights = [];
  for (let y = DATASET_START_YEAR; y <= DATASET_END_YEAR; y++) {
    weights.push({ year: y, w: 1 + (y - DATASET_START_YEAR) * 1.5 });
  }
  const total = weights.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * total;
  for (const { year, w } of weights) {
    r -= w;
    if (r <= 0) return year;
  }
  return DATASET_END_YEAR;
}

const rows = [];

for (let i = 0; i < 850; i++) {
  const city = pick(Object.keys(CITY_CENTERS));
  const [clat, clon] = CITY_CENTERS[city];
  const lat = clat + rand(-0.08, 0.08);
  const lon = clon + rand(-0.08, 0.08);
  const dist = haversine(clat, clon, lat, lon);
  const ptype = pick(TYPES);
  const rooms = ptype === "Flat" ? Math.floor(rand(1, 3.9)) : Math.floor(rand(2, 5.9));
  const baseline = TYPE_SQFT[ptype];
  const area = Math.floor(rand(baseline * 0.65, baseline * 1.45));
  const furn = pick(furnishing);
  const cond = pick(condition);
  const demand = +rand(0.25, 0.95).toFixed(2);
  const avail = +rand(0.15, 0.85).toFixed(2);
  const listingYear = pickListingYear();
  const listingMonth = Math.floor(rand(1, 12.9));
  const rent2026 = computeRent2026(city, ptype, rooms, area, furn, cond, demand, avail);
  const rentHistorical = roundRent(rent2026 / inflationFactor(listingYear));

  rows.push({
    id: `NP-${String(i + 1).padStart(4, "0")}`,
    listing_year: listingYear,
    listing_month: listingMonth,
    city,
    district: pick(DISTRICTS[city] || ["Central"]),
    latitude: +lat.toFixed(5),
    longitude: +lon.toFixed(5),
    distance_from_center_km: +dist.toFixed(3),
    property_type: ptype,
    rooms,
    area_sqft: area,
    furnishing: furn,
    condition: cond,
    amenities: "wifi|parking|water|security",
    amenity_score: +rand(0.35, 0.95).toFixed(2),
    amenity_count: Math.floor(rand(3, 10)),
    nearby_facilities: +rand(0.4, 0.95).toFixed(2),
    demand_index: demand,
    availability: avail,
    booking_frequency: +rand(0.15, 0.85).toFixed(2),
    location_popularity: +rand(0.4, 0.98).toFixed(2),
    monthly_rent_npr: rentHistorical,
    monthly_rent_2026_npr: rent2026,
  });
}

const headers = Object.keys(rows[0]);
const csv = [
  headers.join(","),
  ...rows.map((r) =>
    headers.map((h) => {
      const v = r[h];
      const s = String(v ?? "");
      return s.includes(",") ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(",")
  ),
].join("\n");

const outDir = path.join(__dirname, "..", "backend", "ml", "data");
const out = path.join(outDir, "nepal_rentals.csv");
if (fs.existsSync(out) && !process.argv.includes("--overwrite")) {
  throw new Error(
    "Refusing to overwrite an existing rental dataset. Back it up and pass --overwrite only when replacement is intentional."
  );
}
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(out, csv);
fs.writeFileSync(
  path.join(outDir, "nepal_rentals.metadata.json"),
  JSON.stringify({
    source_type: "synthetic_demo",
    record_count: rows.length,
    generated_by: "scripts/generateDataset.js",
  }, null, 2)
);

const byYear = {};
const byYear2026 = {};
rows.forEach((r) => {
  if (!byYear[r.listing_year]) byYear[r.listing_year] = { count: 0, total: 0 };
  byYear[r.listing_year].count += 1;
  byYear[r.listing_year].total += r.monthly_rent_npr;
  if (!byYear2026[r.listing_year]) byYear2026[r.listing_year] = { count: 0, total: 0 };
  byYear2026[r.listing_year].count += 1;
  byYear2026[r.listing_year].total += r.monthly_rent_2026_npr;
});

const summary = {
  data_provenance: "synthetic_demo",
  period: `${DATASET_START_YEAR}–${DATASET_END_YEAR}`,
  total_listings: rows.length,
  avg_rent_npr: Math.round(rows.reduce((s, r) => s + r.monthly_rent_npr, 0) / rows.length),
  avg_rent_2026_npr: Math.round(rows.reduce((s, r) => s + r.monthly_rent_2026_npr, 0) / rows.length),
  annual_inflation_rate: ANNUAL_INFLATION,
  rent_by_year: Object.entries(byYear)
    .map(([year, v]) => ({
      year: Number(year),
      count: v.count,
      avg_rent_npr: Math.round(v.total / v.count),
    }))
    .sort((a, b) => a.year - b.year),
  rent_trend_2026: Object.entries(byYear2026)
    .map(([year, v]) => ({
      year: Number(year),
      count: v.count,
      avg_rent_npr: Math.round(v.total / v.count),
    }))
    .sort((a, b) => a.year - b.year),
  rent_by_type: TYPES.map((t) => {
    const subset = rows.filter((r) => r.property_type === t);
    return {
      property_type: t,
      count: subset.length,
      avg_rent_npr: Math.round(
        subset.reduce((s, r) => s + r.monthly_rent_npr, 0) / subset.length
      ),
      avg_rent_2026_npr: Math.round(
        subset.reduce((s, r) => s + r.monthly_rent_2026_npr, 0) / subset.length
      ),
    };
  }),
  rent_by_city: Object.entries(
    rows.reduce((acc, r) => {
      if (!acc[r.city]) acc[r.city] = { count: 0, total: 0, total2026: 0 };
      acc[r.city].count += 1;
      acc[r.city].total += r.monthly_rent_npr;
      acc[r.city].total2026 += r.monthly_rent_2026_npr;
      return acc;
    }, {})
  ).map(([city, v]) => ({
    city,
    count: v.count,
    avg_rent_npr: Math.round(v.total / v.count),
    avg_rent_2026_npr: Math.round(v.total2026 / v.count),
  })).sort((a, b) => b.avg_rent_2026_npr - a.avg_rent_2026_npr),
  generated_at: new Date().toISOString(),
  source_file: "backend/ml/data/nepal_rentals.csv",
};

const summaryPath = path.join(__dirname, "..", "ml", "datasetSummary.json");
fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));

console.log(`Wrote ${rows.length} rows -> ${out}`);
console.log(`Summary -> ${summaryPath}`);
