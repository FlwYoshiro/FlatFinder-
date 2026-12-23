const assert = require("node:assert/strict");
const {
  ACTIVE_BOOKING_STATUSES,
  canSubmitPayment,
  reviewStatus,
  canConfirmBooking,
} = require("../functions/bookingWorkflow");

assert.equal(canSubmitPayment("Awaiting Payment"), true);
assert.equal(canSubmitPayment("Rejected"), true);
assert.equal(canSubmitPayment("Payment Submitted"), false);
assert.equal(reviewStatus("Payment Submitted", "start"), "Under Verification");
assert.equal(reviewStatus("Under Verification", "verify"), "Payment Verified");
assert.equal(reviewStatus("Payment Submitted", "reject"), "Rejected");
assert.equal(canConfirmBooking("Payment Verified"), true);
assert.equal(canConfirmBooking("Payment Submitted"), false);
assert.equal(ACTIVE_BOOKING_STATUSES.has("Booking Confirmed"), true);
assert.equal(ACTIVE_BOOKING_STATUSES.has("Rejected"), false);
assert.throws(() => reviewStatus("Awaiting Payment", "verify"), /Cannot verify/);

console.log("Booking payment status transitions passed.");
