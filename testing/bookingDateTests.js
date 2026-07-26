const {
  startOfToday,
  addDays,
  applyCheckInTime,
  validateBookingDates,
  defaultCheckOutAfter,
  daysBetween,
  MAX_STAY_NIGHTS,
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
  const inD = applyCheckInTime(addDays(startOfToday(), 1), 14, 0);
  const out = applyCheckInTime(addDays(startOfToday(), 8), 14, 0);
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

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
