const assert = require("node:assert/strict");
const { bookingOverlaps } = require("../functions/bookingReservations");

const activeBooking = {
  status: "Booking Confirmed",
  moveInDate: "2026-12-10",
  moveOutDate: "2026-12-17",
};

assert.equal(bookingOverlaps(activeBooking, "2026-12-12", "2026-12-15"), true);
assert.equal(bookingOverlaps(activeBooking, "2026-12-17", "2026-12-20"), false);
assert.equal(bookingOverlaps(activeBooking, "2026-12-01", "2026-12-10"), false);
assert.equal(bookingOverlaps({ ...activeBooking, status: "Rejected" }, "2026-12-12", "2026-12-15"), false);
assert.equal(bookingOverlaps({ status: "pending" }, "2026-12-12", "2026-12-15"), true);
assert.equal(bookingOverlaps({ ...activeBooking, status: "pending" }, "2026-12-12", "2026-12-15"), true);

console.log("Booking date-overlap reservation tests passed.");
