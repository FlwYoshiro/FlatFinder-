/**
 * Quick check: price should change with type, sqft, rooms, furnishing, condition, district.
 * Run: node scripts/testPriceVariation.js
 */
const fs = require("fs");
const path = require("path");

const ART = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "ml", "modelArtifacts.json"), "utf8")
);
const lr = ART.linear_regression;

const FURN = { Unfurnished: 0, "Semi-Furnished": 1, "Fully Furnished": 2 };
const COND = { Poor: 0, Average: 1, Good: 2, Excellent: 3 };
const TYPE_SCORE = {
  House: 3.2, Villa: 3.8, Flat: 2.5, Apartment: 2.8,
  "Entire Flat": 3, Studio: 2,
};
const CITIES = ["Kathmandu", "Lalitpur", "Bhaktapur", "Pokhara", "Biratnagar", "Chitwan", "Butwal"];
const TYPES = ["Shared Room", "Private Room", "Bedsit", "Studio", "Entire Flat"];
const TYPE_MULT = { House: 1.25, Villa: 1.55, Flat: 1.0, Apartment: 1.12 };

function predictRaw(listing) {
  const city = listing.city || "Kathmandu";
  const modelType = listing.modelType || "Entire Flat";
  const raw = [
    listing.distance ?? 2,
    listing.rooms ?? 2,
    listing.area_sqft ?? 800,
    0.55,
    0.65,
    0.6,
    0.5,
    0.3,
    0.7,
    FURN[listing.furnishing] ?? 1,
    COND[listing.condition] ?? 2,
    TYPE_SCORE[listing.type] ?? 2.5,
    ...CITIES.map((c) => (city === c ? 1 : 0)),
    ...TYPES.map((t) => (modelType === t ? 1 : 0)),
  ];
  let score = lr.intercept || 0;
  raw.forEach((v, j) => { score += (lr.coefficients[j] || 0) * v; });
  const mult = TYPE_MULT[listing.type] ?? 1;
  return Math.max(5000, Math.round(score * mult));
}

const cases = [
  { label: "Flat KTM", type: "Flat", city: "Kathmandu", rooms: 2, area_sqft: 750, furnishing: "Semi-Furnished", condition: "Good", modelType: "Entire Flat" },
  { label: "Villa KTM", type: "Villa", city: "Kathmandu", rooms: 4, area_sqft: 2200, furnishing: "Fully Furnished", condition: "Excellent", modelType: "Entire Flat" },
  { label: "Flat Pokhara", type: "Flat", city: "Pokhara", rooms: 2, area_sqft: 750, furnishing: "Semi-Furnished", condition: "Good", modelType: "Entire Flat" },
  { label: "Unfurnished", type: "Flat", city: "Kathmandu", rooms: 2, area_sqft: 750, furnishing: "Unfurnished", condition: "Average", modelType: "Entire Flat" },
  { label: "1 room small", type: "Flat", city: "Kathmandu", rooms: 1, area_sqft: 400, furnishing: "Semi-Furnished", condition: "Good", modelType: "Entire Flat" },
];

const prices = cases.map((c) => ({ ...c, price: predictRaw(c) }));
console.log(prices);
const unique = new Set(prices.map((p) => p.price));
console.log("Unique prices:", unique.size, [...unique]);
