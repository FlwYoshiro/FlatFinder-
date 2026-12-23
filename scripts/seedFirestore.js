// scripts/seedFirestore.js — seed Firestore with AI-priced listings
// Usage: node scripts/seedFirestore.js

if (!process.argv.includes("--allow-synthetic")) {
  console.error("Refusing to seed generated sample listings. Pass --allow-synthetic for a demo-only database.");
  process.exit(1);
}

const admin = require("firebase-admin");
const path = require("path");

try {
  const serviceAccount = require("../serviceAccountKey.json");
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
} catch {
  console.error("Missing serviceAccountKey.json — download from Firebase Console.");
  process.exit(1);
}

const db = admin.firestore();

const IMAGE_POOLS = {
  House: [
    "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80",
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80",
    "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=800&q=80",
    "https://images.unsplash.com/photo-1570129477492-879c2b655d50?w=800&q=80",
  ],
  Villa: [
    "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800&q=80",
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80",
    "https://images.unsplash.com/photo-1600566753190-17f0baa2a6a3?w=800&q=80",
    "https://images.unsplash.com/photo-1617104551722-7903d96085f6?w=800&q=80",
  ],
  Flat: [
    "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=80",
    "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80",
    "https://images.unsplash.com/photo-1554995207-c18c203602cb?w=800&q=80",
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&q=80",
  ],
  Apartment: [
    "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&q=80",
    "https://images.unsplash.com/photo-1536376072261-38c75010e6c9?w=800&q=80",
    "https://images.unsplash.com/photo-1486305070521-1ac7f08677b5?w=800&q=80",
    "https://images.unsplash.com/photo-1501183633680-dcba9bb2a2b2?w=800&q=80",
  ],
};

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function imageForListing(type, district, title, index) {
  const pool = IMAGE_POOLS[type] || IMAGE_POOLS.Flat;
  const key = `${district}|${title}|${type}|${index}`;
  return pool[hashString(key) % pool.length];
}

const TYPE_MULT = { House: 1.25, Villa: 1.55, Flat: 1.0, Apartment: 1.12 };
const TYPE_SQFT = { House: 1200, Villa: 2200, Flat: 750, Apartment: 950 };
const CITY_BASE = {
  Kathmandu: 28000, Lalitpur: 26000, Bhaktapur: 22000,
  Pokhara: 21000, Biratnagar: 16000, Chitwan: 18000, Butwal: 15000,
};
const FURN_MULT = { Unfurnished: 0.86, "Semi-Furnished": 1, "Fully Furnished": 1.15 };
const COND_MULT = { Average: 0.92, Good: 1, Excellent: 1.14 };

function getCityBucket(name) {
  const n = String(name).toLowerCase();
  if (n.includes("pokhara") || n.includes("lakeside")) return "Pokhara";
  if (n.includes("lalitpur") || n.includes("patan")) return "Lalitpur";
  if (n.includes("bhaktapur")) return "Bhaktapur";
  if (n.includes("biratnagar") || n.includes("dharan")) return "Biratnagar";
  if (n.includes("chitwan") || n.includes("bharatpur") || n.includes("sauraha")) return "Chitwan";
  if (n.includes("butwal") || n.includes("lumbini")) return "Butwal";
  return "Kathmandu";
}

function computePrice(district, type, rooms, areaSqft, furnishing, condition, popularity) {
  const bucket = getCityBucket(district);
  const base = CITY_BASE[bucket] || 14000;
  const typeMult = TYPE_MULT[type] || 1;
  const baseline = TYPE_SQFT[type] || 800;
  const areaFactor = 1 + ((areaSqft - baseline) / baseline) * 0.45;
  const roomFactor = 1 + (rooms - 2) * 0.1 + (rooms === 1 ? -0.07 : 0);
  const raw =
    base * typeMult * areaFactor * roomFactor *
    (FURN_MULT[furnishing] || 1) * (COND_MULT[condition] || 1) *
    (0.9 + popularity * 0.18);
  return Math.round(Math.max(8000, raw) / 500) * 500;
}

const DISTRICTS = [
  { name: "Kathmandu", lat: 27.7172, lng: 85.324, popularity: 1 },
  { name: "Lalitpur", lat: 27.6588, lng: 85.3247, popularity: 0.95 },
  { name: "Pokhara", lat: 28.2096, lng: 83.9856, popularity: 0.98 },
  { name: "Thamel (Kathmandu)", lat: 27.715, lng: 85.3123, popularity: 0.99 },
  { name: "Chitwan", lat: 27.5291, lng: 84.3542, popularity: 0.85 },
  { name: "Biratnagar", lat: 26.4525, lng: 87.2718, popularity: 0.8 },
  { name: "Butwal", lat: 27.7, lng: 83.4483, popularity: 0.76 },
  { name: "Nagarkot", lat: 27.7154, lng: 85.5203, popularity: 0.78 },
  { name: "Lumbini", lat: 27.4842, lng: 83.276, popularity: 0.8 },
  { name: "Dharan", lat: 26.8144, lng: 87.2798, popularity: 0.75 },
];

function buildSeedRows() {
  const TYPE_ROTATION = ["House", "Villa", "Flat", "Apartment"];
  const FURNISHING = ["Unfurnished", "Semi-Furnished", "Fully Furnished"];
  const CONDITION = ["Average", "Good", "Excellent"];
  const rows = [];

  DISTRICTS.forEach((d, di) => {
    const type = TYPE_ROTATION[di % 4];
    const rooms = type === "Flat" ? 1 + (di % 3) : type === "Villa" ? 4 : 3;
    const area =
      type === "Villa" ? 2100 + di * 40
      : type === "House" ? 1350 + di * 30
      : type === "Apartment" ? 900 + di * 25
      : 700 + di * 20;
    const furnishing = FURNISHING[di % 3];
    const condition = CONDITION[di % 3];
    const title = `${type} in ${d.name.replace(/ \(.*\)/, "")}`;
    const img = imageForListing(type, d.name, title, di);
    const price = computePrice(d.name, type, rooms, area, furnishing, condition, d.popularity);

    rows.push({
      title,
      image: img,
      imageUrl: img,
      price,
      address: d.name,
      suburb: d.name,
      city: d.name,
      district: d.name,
      rooms,
      area_sqft: area,
      available: 1,
      tag: "wifi,parking,furnished",
      type,
      propertyCategory: type.toLowerCase(),
      furnishing,
      condition,
      amenities: "wifi,parking,security,water",
      description: `${type} · ${rooms} bed · ${area} sqft · ${furnishing} · ${condition}. AI-priced.`,
      latitude: d.lat,
      longitude: d.lng,
      location_popularity: d.popularity,
      demand_index: 0.5 + d.popularity * 0.35,
      rating: 4.3,
      postedBy: "seed",
      postedByEmail: "seed@flatsync.app",
      isDemoData: true,
    });
  });
  return rows;
}

async function seed() {
  const listings = buildSeedRows();
  const batch = db.batch();

  listings.forEach((listing) => {
    const ref = db.collection("listings").doc();
    batch.set(ref, { ...listing, createdAt: admin.firestore.FieldValue.serverTimestamp() });
  });

  await batch.commit();
  console.log(`Seeded ${listings.length} listings with varied AI prices.`);
  listings.forEach((l) => console.log(`  ${l.type} @ ${l.district}: Rs.${l.price}`));
  process.exit(0);
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
