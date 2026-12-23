const ACTIVE_BOOKING_STATUSES = new Set([
  "Awaiting Payment",
  "Payment Submitted",
  "Under Verification",
  "Payment Verified",
  "Booking Confirmed",
]);

function canSubmitPayment(status) {
  return status === "Awaiting Payment" || status === "Rejected";
}

function reviewStatus(status, decision) {
  if (decision === "start" && status === "Payment Submitted") return "Under Verification";
  if (decision === "verify" && ["Under Verification", "Payment Submitted"].includes(status)) {
    return "Payment Verified";
  }
  if (decision === "reject" && ["Under Verification", "Payment Submitted"].includes(status)) {
    return "Rejected";
  }
  throw new Error(`Cannot ${decision} a payment in status "${status}".`);
}

function canConfirmBooking(status) {
  return status === "Payment Verified";
}

module.exports = {
  ACTIVE_BOOKING_STATUSES,
  canSubmitPayment,
  reviewStatus,
  canConfirmBooking,
};
