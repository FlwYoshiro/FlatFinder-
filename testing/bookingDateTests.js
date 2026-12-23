const {
  startOfToday,
  addDays,
  validateBookingDates,
  defaultCheckOutAfter,
  daysBetween,
  MAX_STAY_NIGHTS,
  parseLocalDateInput,
  toISODateString,
} = require("../helpers/bookingDates");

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

console.log("\nBooking date validation tests\n");

test("past check-in is invalid", () => {
  const yesterday = addDays(startOfToday(), -1);
  const out = addDays(startOfToday(), 3);
  const r = validateBookingDates(yesterday, out);
  if (r.valid || !r.errors.checkIn) throw new Error("expected checkIn error");
});

test("check-out same day as check-in is invalid", () => {
  const t = startOfToday();
  const r = validateBookingDates(t, t);
  if (r.valid || !r.errors.checkOut) throw new Error("expected checkOut error");
});

test("check-out before check-in is invalid", () => {
  const inD = addDays(startOfToday(), 5);
  const out = addDays(startOfToday(), 2);
  const r = validateBookingDates(inD, out);
  if (r.valid) throw new Error("expected invalid");
});

test("valid range returns nights", () => {
  const inD = startOfToday();
  const out = addDays(inD, 7);
  const r = validateBookingDates(inD, out);
  if (!r.valid || r.nights !== 7) throw new Error(`expected 7 nights got ${r.nights}`);
});

test("defaultCheckOutAfter bumps checkout", () => {
  const inD = addDays(startOfToday(), 10);
  const badOut = addDays(startOfToday(), 5);
  const fixed = defaultCheckOutAfter(inD, badOut);
  if (fixed <= inD) throw new Error("checkout should be after checkin");
});

test("stay over 90 nights is invalid", () => {
  const inD = startOfToday();
  const out = addDays(inD, MAX_STAY_NIGHTS + 1);
  const r = validateBookingDates(inD, out);
  if (r.valid || !r.errors.checkOut) throw new Error("expected max stay error");
});

test("local date input round-trips without a UTC date shift", () => {
  const parsed = parseLocalDateInput("2027-03-14");
  if (!parsed || toISODateString(parsed) !== "2027-03-14") {
    throw new Error("expected the selected local date to round-trip");
  }
});

test("invalid calendar date input is rejected", () => {
  if (parseLocalDateInput("2027-02-30") !== null) {
    throw new Error("expected invalid date input to be rejected");
  }
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
