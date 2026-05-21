/**
 * 28 mixed Nepal rentals — prices from 2020–2026 ML formula (computeMonthlyRent).
 * Types: 7 House, 7 Villa, 7 Flat, 7 Apartment across popular districts.
 */
import { NEPAL_DISTRICTS } from "../config/nepalLocations";

export const SAMPLE_LISTING_COUNT = 28;

export const SAMPLE_LISTING_SPECS = [
  { districtId: "kathmandu", type: "House", rooms: 4, areaSqft: 1350, furnishing: "Fully Furnished", condition: "Excellent" },
  { districtId: "pokhara", type: "Villa", rooms: 5, areaSqft: 2200, furnishing: "Fully Furnished", condition: "Excellent" },
  { districtId: "lalitpur", type: "Flat", rooms: 2, areaSqft: 720, furnishing: "Semi-Furnished", condition: "Good" },
  { districtId: "thamel", type: "Apartment", rooms: 2, areaSqft: 900, furnishing: "Fully Furnished", condition: "Good" },
  { districtId: "chitwan", type: "House", rooms: 3, areaSqft: 1280, furnishing: "Semi-Furnished", condition: "Good" },
  { districtId: "lakeside", type: "Villa", rooms: 4, areaSqft: 2100, furnishing: "Fully Furnished", condition: "Excellent" },
  { districtId: "biratnagar", type: "Flat", rooms: 2, areaSqft: 680, furnishing: "Unfurnished", condition: "Average" },
  { districtId: "butwal", type: "Apartment", rooms: 3, areaSqft: 950, furnishing: "Semi-Furnished", condition: "Good" },
  { districtId: "nagarkot", type: "House", rooms: 3, areaSqft: 1400, furnishing: "Fully Furnished", condition: "Excellent" },
  { districtId: "mustang", type: "Villa", rooms: 3, areaSqft: 1900, furnishing: "Semi-Furnished", condition: "Good" },
  { districtId: "bhaktapur", type: "Flat", rooms: 1, areaSqft: 550, furnishing: "Semi-Furnished", condition: "Good" },
  { districtId: "patan", type: "Apartment", rooms: 3, areaSqft: 1020, furnishing: "Fully Furnished", condition: "Excellent" },
  { districtId: "dharan", type: "House", rooms: 3, areaSqft: 1200, furnishing: "Semi-Furnished", condition: "Average" },
  { districtId: "lumbini", type: "Villa", rooms: 4, areaSqft: 2000, furnishing: "Fully Furnished", condition: "Good" },
  { districtId: "hetauda", type: "Flat", rooms: 2, areaSqft: 750, furnishing: "Unfurnished", condition: "Average" },
  { districtId: "birgunj", type: "Apartment", rooms: 2, areaSqft: 880, furnishing: "Semi-Furnished", condition: "Good" },
  { districtId: "sauraha", type: "House", rooms: 3, areaSqft: 1250, furnishing: "Fully Furnished", condition: "Good" },
  { districtId: "jomsom", type: "Villa", rooms: 3, areaSqft: 1850, furnishing: "Semi-Furnished", condition: "Average" },
  { districtId: "koteshwor", type: "Flat", rooms: 2, areaSqft: 800, furnishing: "Fully Furnished", condition: "Good" },
  { districtId: "bharatpur", type: "Apartment", rooms: 3, areaSqft: 920, furnishing: "Semi-Furnished", condition: "Good" },
  { districtId: "ilam", type: "House", rooms: 4, areaSqft: 1300, furnishing: "Unfurnished", condition: "Good" },
  { districtId: "dhulikhel", type: "Villa", rooms: 4, areaSqft: 2050, furnishing: "Fully Furnished", condition: "Excellent" },
  { districtId: "nepalgunj", type: "Flat", rooms: 1, areaSqft: 600, furnishing: "Semi-Furnished", condition: "Average" },
  { districtId: "janakpur", type: "Apartment", rooms: 2, areaSqft: 850, furnishing: "Unfurnished", condition: "Average" },
  { districtId: "bhairahawa", type: "House", rooms: 3, areaSqft: 1180, furnishing: "Semi-Furnished", condition: "Good" },
  { districtId: "surkhet", type: "Flat", rooms: 2, areaSqft: 700, furnishing: "Semi-Furnished", condition: "Good" },
  { districtId: "itahari", type: "Apartment", rooms: 3, areaSqft: 980, furnishing: "Fully Furnished", condition: "Good" },
  { districtId: "banepa", type: "House", rooms: 2, areaSqft: 1100, furnishing: "Semi-Furnished", condition: "Average" },
];

export function getDistrictForSpec(spec) {
  return NEPAL_DISTRICTS.find((d) => d.id === spec.districtId) || NEPAL_DISTRICTS[0];
}
