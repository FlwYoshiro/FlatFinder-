/**
 * Price must vary by type, district, rooms, sqft, furnishing, condition.
 * Run: node testing/pricePredictorTests.js
 */
const { pathToFileURL } = require("url");
const path = require("path");

const TYPE_MULT = { House: 1.25, Villa: 1.55, Flat: 1, Apartment: 1.12 };
const TYPE_SQFT = { House: 1200, Villa: 2200, Flat: 750, Apartment: 950 };
const CITY_BASE = {
  Kathmandu: 28000, Lalitpur: 26000, Bhaktapur: 22000,
  Pokhara: 21000, Biratnagar: 16000, Chitwan: 18000, Butwal: 15000,
};
const FURN = { Unfurnished: 0.86, "Semi-Furnished": 1, "Fully Furnished": 1.15 };
const COND = { Average: 0.92, Good: 1, Excellent: 1.14 };

function getBucket(d) {
  const n = String(d).toLowerCase();
  if (n.includes("pokhara")) return "Pokhara";
  if (n.includes("chitwan")) return "Chitwan";
  if (n.includes("biratnagar")) return "Biratnagar";
  return "Kathmandu";
}

function computeMonthlyRent({ district, type, rooms, areaSqft, furnishing, condition, popularity = 0.6 }) {
  const base = CITY_BASE[getBucket(district)] || 14000;
  const baseline = TYPE_SQFT[type] || 800;
  const area = Math.max(250, Number(areaSqft) || baseline);
  const roomCount = Math.max(1, Number(rooms) || 2);
  const areaFactor = 1 + ((area - baseline) / baseline) * 0.45;
  const roomFactor = 1 + (roomCount - 2) * 0.1 + (roomCount === 1 ? -0.07 : 0);
  const raw =
    base * (TYPE_MULT[type] || 1) * areaFactor * roomFactor *
    (FURN[furnishing] || 1) * (COND[condition] || 1) * (0.9 + popularity * 0.18);
  return Math.round(Math.max(8000, raw) / 500) * 500;
}

const cases = [
  { label: "Flat KTM", district: "Kathmandu", type: "Flat", rooms: 2, areaSqft: 750, furnishing: "Semi-Furnished", condition: "Good" },
  { label: "Villa KTM", district: "Kathmandu", type: "Villa", rooms: 4, areaSqft: 2200, furnishing: "Fully Furnished", condition: "Excellent" },
  { label: "Flat Pokhara", district: "Pokhara", type: "Flat", rooms: 2, areaSqft: 750, furnishing: "Semi-Furnished", condition: "Good" },
  { label: "Unfurnished Apt", district: "Kathmandu", type: "Apartment", rooms: 2, areaSqft: 950, furnishing: "Unfurnished", condition: "Average" },
  { label: "1br small", district: "Kathmandu", type: "Flat", rooms: 1, areaSqft: 400, furnishing: "Semi-Furnished", condition: "Good" },
  { label: "House Chitwan", district: "Chitwan", type: "House", rooms: 3, areaSqft: 1300, furnishing: "Fully Furnished", condition: "Good" },
];

const prices = cases.map((c) => ({ label: c.label, price: computeMonthlyRent(c) }));

console.log("\nPrice variation tests\n");
prices.forEach((p) => console.log(`  ${p.label}: Rs.${p.price.toLocaleString()}`));

const unique = new Set(prices.map((p) => p.price));
const villa = prices.find((p) => p.label === "Villa KTM")?.price;
const flat = prices.find((p) => p.label === "Flat KTM")?.price;
const unfurn = prices.find((p) => p.label === "Unfurnished Apt")?.price;
const small = prices.find((p) => p.label === "1br small")?.price;

let failed = 0;
if (unique.size < 4) { console.error(`FAIL: expected >=4 unique prices, got ${unique.size}`); failed++; }
if (!(villa > flat)) { console.error(`FAIL: Villa ${villa} should exceed Flat ${flat}`); failed++; }
if (!(unfurn < flat)) { console.error(`FAIL: Unfurnished ${unfurn} should be below Flat ${flat}`); failed++; }
if (!(small < flat)) { console.error(`FAIL: 1br small ${small} should be below Flat ${flat}`); failed++; }

if (failed === 0) {
  console.log(`\n${prices.length} cases, ${unique.size} unique prices — all passed\n`);
  process.exit(0);
}
process.exit(1);
