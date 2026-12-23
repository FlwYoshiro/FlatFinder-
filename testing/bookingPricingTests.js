const {
  startOfToday,
  addDays,
  toISODateString,
} = require("../helpers/bookingDates");
const { calculateBookingQuote } = require("../helpers/bookingQuote");

function computeBookingTotal(monthlyRent, start, end) {
  const quote = calculateBookingQuote(
    monthlyRent,
    toISODateString(start),
    toISODateString(end)
  );
  return {
    nights: quote.stayNights,
    nightlyRate: quote.nightlyRent,
    totalCostNpr: quote.totalRentalPrice,
  };
}

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✅  ${name}`);
    passed++;
  } catch (e) {
    console.log(`  ❌  ${name}: ${e.message}`);
    failed++;
  }
}

console.log("\nBooking pricing tests\n");

test("7 nights from monthly 30000", () => {
  const inD = startOfToday();
  const out = addDays(inD, 7);
  const r = computeBookingTotal(30000, inD, out);
  if (r.nights !== 7) throw new Error(`expected 7 nights got ${r.nights}`);
  const expectedRough = Math.round((30000 / 30) * 7);
  if (Math.abs(r.totalCostNpr - expectedRough) > 1000) {
    throw new Error(`total ${r.totalCostNpr} vs ~${expectedRough}`);
  }
});

test("ISO date strings", () => {
  const d = addDays(startOfToday(), 3);
  const iso = toISODateString(d);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error(iso);
});

test("longer stay costs more", () => {
  const inD = startOfToday();
  const short = computeBookingTotal(25000, inD, addDays(inD, 3));
  const long = computeBookingTotal(25000, inD, addDays(inD, 10));
  if (long.totalCostNpr <= short.totalCostNpr) throw new Error("long stay should cost more");
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
