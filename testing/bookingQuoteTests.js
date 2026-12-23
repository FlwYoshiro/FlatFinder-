const assert = require("node:assert/strict");
const { calculateBookingQuote, getStayDates } = require("../helpers/bookingQuote");

const oneWeek = calculateBookingQuote(30000, "2026-12-10", "2026-12-17");
assert.equal(oneWeek.monthlyRent, 30000);
assert.equal(oneWeek.nightlyRent, 1000);
assert.equal(oneWeek.stayNights, 7);
assert.equal(oneWeek.totalRentalPrice, 7000);
assert.equal(oneWeek.advanceAmount, 1750);
assert.equal(oneWeek.remainingBalance, 5250);

const shortStay = calculateBookingQuote(24000, "2026-12-10", "2026-12-12");
const longerStay = calculateBookingQuote(24000, "2026-12-10", "2026-12-20");
assert.ok(longerStay.totalRentalPrice > shortStay.totalRentalPrice);
assert.equal(getStayDates("2026-12-10", "2026-12-12").length, 2);

assert.throws(
  () => calculateBookingQuote(30000, "2026-12-10", "2026-12-10"),
  /between 1 and 90 nights/
);
assert.throws(
  () => calculateBookingQuote(30000, "2026-02-30", "2026-03-02"),
  /valid move-in and move-out dates/
);
assert.throws(
  () => calculateBookingQuote(30000, "2026-12-10", "2027-03-11"),
  /between 1 and 90 nights/
);

console.log("Booking quote and date range tests passed.");
