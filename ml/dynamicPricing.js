/**
 * Dynamic pricing + booking totals (monthly rent → nightly × nights).
 */
import { daysBetween, toISODateString } from "../helpers/bookingDates";

const SEASON_MAP = {
  1: 0.05, 2: 0.03, 3: 0, 4: -0.02, 5: -0.05, 6: -0.08,
  7: -0.05, 8: 0, 9: 0.05, 10: 0.12, 11: 0.08, 12: 0.1,
};

const DAYS_PER_MONTH = 30;

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

export function seasonalMultiplier(month = new Date().getMonth() + 1) {
  return 1 + (SEASON_MAP[month] ?? 0);
}

/**
 * Adjust monthly base rent using demand, season, etc. (duration uses 30-day month).
 */
export function computeDynamicPrice(monthlyRentNpr, options = {}) {
  const {
    demandIndex = 0.5,
    bookingFrequency = 0.3,
    locationPopularity = 0.5,
    availability = 0.5,
    seasonFactor = null,
    durationDays = 30,
  } = options;

  const demandMult = 1 + 0.18 * clamp(demandIndex);
  const bookingMult = 1 + 0.12 * clamp(bookingFrequency);
  const locationMult = 1 + 0.15 * clamp(locationPopularity);
  const availabilityMult = 1 - 0.22 * clamp(availability);
  const seasonMult = seasonFactor != null ? 1 + seasonFactor : seasonalMultiplier();
  const durationMult = 1 - Math.min(0.15, Math.max(0, (durationDays - 30) * 0.002));

  const combined = demandMult * bookingMult * locationMult * availabilityMult * seasonMult * durationMult;
  const adjustedMonthly = Math.max(0, Math.round(monthlyRentNpr * combined));
  const nightlyRate = Math.round(adjustedMonthly / DAYS_PER_MONTH);

  return {
    basePrice: Math.round(monthlyRentNpr),
    adjustedPrice: adjustedMonthly,
    dailyRate: nightlyRate,
    nightlyRate,
    multiplier: +combined.toFixed(4),
    breakdown: {
      demand: +demandMult.toFixed(4),
      bookingFrequency: +bookingMult.toFixed(4),
      locationPopularity: +locationMult.toFixed(4),
      availability: +availabilityMult.toFixed(4),
      season: +seasonMult.toFixed(4),
      duration: +durationMult.toFixed(4),
    },
  };
}

/**
 * Total stay cost from monthly offer/list price × nights (calendar-accurate).
 */
export function computeBookingTotal(monthlyRentNpr, startDate, endDate, options = {}) {
  const start = typeof startDate === "string" ? new Date(startDate + "T12:00:00") : startDate;
  const end = typeof endDate === "string" ? new Date(endDate + "T12:00:00") : endDate;
  const nights = daysBetween(start, end);
  const pricing = computeDynamicPrice(monthlyRentNpr, { ...options, durationDays: Math.max(30, nights) });

  const totalCostNpr = pricing.nightlyRate * nights;

  return {
    ...pricing,
    durationDays: nights,
    nights,
    totalCostNpr,
    total_cost_npr: totalCostNpr,
    daily_rate: pricing.nightlyRate,
    dailyRate: pricing.nightlyRate,
    startDate: toISODateString(start),
    endDate: toISODateString(end),
  };
}
