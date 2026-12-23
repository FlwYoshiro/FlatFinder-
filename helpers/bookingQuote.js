const DAYS_PER_MONTH = 30;
const MAX_STAY_NIGHTS = 90;

function parseDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Choose valid move-in and move-out dates.");
  }
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) {
    throw new Error("Choose valid move-in and move-out dates.");
  }
  return timestamp;
}

function calculateBookingQuote(monthlyRent, moveInDate, moveOutDate) {
  const rent = Number(monthlyRent);
  if (!Number.isSafeInteger(rent) || rent <= 0) {
    throw new Error("Monthly rent must be a positive whole NPR amount.");
  }

  const start = parseDateOnly(moveInDate);
  const end = parseDateOnly(moveOutDate);
  const nights = (end - start) / 86400000;
  if (!Number.isInteger(nights) || nights < 1 || nights > MAX_STAY_NIGHTS) {
    throw new Error(`Choose a stay between 1 and ${MAX_STAY_NIGHTS} nights.`);
  }

  const nightlyRent = Math.round(rent / DAYS_PER_MONTH);
  const totalRentalPrice = nightlyRent * nights;
  const advanceAmount = Math.round(totalRentalPrice * 0.25);
  return {
    monthlyRent: rent,
    nightlyRent,
    stayNights: nights,
    totalRentalPrice,
    advanceAmount,
    remainingBalance: totalRentalPrice - advanceAmount,
  };
}

function getStayDates(moveInDate, moveOutDate) {
  const start = parseDateOnly(moveInDate);
  const end = parseDateOnly(moveOutDate);
  const nights = (end - start) / 86400000;
  if (!Number.isInteger(nights) || nights < 1 || nights > MAX_STAY_NIGHTS) {
    throw new Error(`Choose a stay between 1 and ${MAX_STAY_NIGHTS} nights.`);
  }
  return Array.from({ length: nights }, (_, index) =>
    new Date(start + index * 86400000).toISOString().slice(0, 10)
  );
}

module.exports = {
  MAX_STAY_NIGHTS,
  calculateBookingQuote,
  getStayDates,
};
