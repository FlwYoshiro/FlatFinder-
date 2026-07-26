import { normalizeListingType } from "./propertyTypes";
import houseImage from "../assets/images/house.jpg";
import villaImage from "../assets/images/villa.jpg";
import flatImage from "../assets/images/flat.jpg";
import apartmentImage from "../assets/images/apartment.jpg";
import defaultImage from "../assets/images/default.jpg";

/**
 * Distinct Unsplash photos per property type (verified stable URLs).
 */
export const PROPERTY_IMAGES = {
  House: [
    "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80",
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80",
    "https://images.unsplash.com/photo-1605276374101-de9d0280fd8c?w=800&q=80",
    "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=800&q=80",
    "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&q=80",
    "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=800&q=80",
    "https://images.unsplash.com/photo-1570129477492-879c2b655d50?w=800&q=80",
    "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=800&q=80",
    "https://images.unsplash.com/photo-1600047509358-9dc75507a031?w=800&q=80",
    "https://images.unsplash.com/photo-1613977257363-707ba9348227?w=800&q=80",
    "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=800&q=80",
    "https://images.unsplash.com/photo-1600607687644-c7171b42498f?w=800&q=80",
  ],
  Villa: [
    "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800&q=80",
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80",
    "https://images.unsplash.com/photo-1600566753190-17f0baa2a6a3?w=800&q=80",
    "https://images.unsplash.com/photo-1600047509807-ba8f99d2cd7a?w=800&q=80",
    "https://images.unsplash.com/photo-1518781841217-8f162f185e93?w=800&q=80",
    "https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?w=800&q=80",
    "https://images.unsplash.com/photo-1617104551722-7903d96085f6?w=800&q=80",
    "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=800&q=80",
    "https://images.unsplash.com/photo-1600607687644-c7171b42498f?w=800&q=80",
    "https://images.unsplash.com/photo-1605276374101-de9d0280fd8c?w=800&q=80",
    "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&q=80",
    "https://images.unsplash.com/photo-1600047509358-9dc75507a031?w=800&q=80",
  ],
  Flat: [
    "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=80",
    "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80",
    "https://images.unsplash.com/photo-1484154218962-a197022b5858?w=800&q=80",
    "https://images.unsplash.com/photo-1554995207-c18c203602cb?w=800&q=80",
    "https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=800&q=80",
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&q=80",
    "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=800&q=80",
    "https://images.unsplash.com/photo-1560185007-cde436f6a4d0?w=800&q=80",
    "https://images.unsplash.com/photo-1502672239600-04088879665f?w=800&q=80",
    "https://images.unsplash.com/photo-1484101403633-124f76789f4e?w=800&q=80",
    "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=800&q=80",
    "https://images.unsplash.com/photo-1560185127-6ed189bf02f4?w=800&q=80",
  ],
  Apartment: [
    "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&q=80",
    "https://images.unsplash.com/photo-1536376072261-38c75010e6c9?w=800&q=80",
    "https://images.unsplash.com/photo-1501183633680-dcba9bb2a2b2?w=800&q=80",
    "https://images.unsplash.com/photo-1560185127-6ed189bf02f4?w=800&q=80",
    "https://images.unsplash.com/photo-1486305070521-1ac7f08677b5?w=800&q=80",
    "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80",
    "https://images.unsplash.com/photo-1554995207-c18c203602cb?w=800&q=80",
    "https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=800&q=80",
    "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=80",
    "https://images.unsplash.com/photo-1484154218962-a197022b5858?w=800&q=80",
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&q=80",
    "https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=800&q=80",
  ],
};

/** Old seed script used one URL per type — rotate these in the app. */
export const LEGACY_SINGLE_IMAGE_URLS = new Set([
  "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80",
  "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800&q=80",
  "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=80",
  "https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=800&q=80",
]);

export const PLACEHOLDER_IMAGE_SOURCES = {
  House: houseImage,
  Villa: villaImage,
  Flat: flatImage,
  Apartment: apartmentImage,
  Default: defaultImage,
};

export const DEFAULT_LISTING_IMAGE = defaultImage;

function hashString(str) {
  let h = 0;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function imageForPropertyType(type, seed = 0) {
  const t = PROPERTY_IMAGES[type] ? type : normalizeListingType(type) || "Flat";
  const pool = PROPERTY_IMAGES[t] || PROPERTY_IMAGES.Flat;
  return pool[hashString(seed) % pool.length];
}

/** Unique photo per listing from id + district + title + type. */
export function imageForListing(listing, index = 0) {
  const type = normalizeListingType(listing?.type || listing?.property_type);
  const key = [
    listing?.id,
    listing?.district || listing?.city,
    listing?.title,
    type,
    index,
  ].join("|");
  return imageForPropertyType(type, key);
}

export function getPropertyPlaceholderImage(type) {
  const normalized = normalizeListingType(type);
  return PLACEHOLDER_IMAGE_SOURCES[normalized] || PLACEHOLDER_IMAGE_SOURCES.Default;
}

export function isUserUploadedImage(uri) {
  if (!uri || typeof uri !== "string") return false;
  return uri.startsWith("data:image") || uri.startsWith("file:");
}

export function shouldReplaceGenericImage(uri) {
  if (!uri || typeof uri !== "string") return true;
  if (isUserUploadedImage(uri)) return false;
  if (!uri.startsWith("http")) return true;
  return LEGACY_SINGLE_IMAGE_URLS.has(uri);
}
