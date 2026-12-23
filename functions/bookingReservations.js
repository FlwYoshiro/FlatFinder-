const { createHash } = require("node:crypto");
const { ACTIVE_BOOKING_STATUSES } = require("./bookingWorkflow");
const { getStayDates } = require("../helpers/bookingQuote");

function reservationRefs(db, listingId, moveInDate, moveOutDate) {
  return getStayDates(moveInDate, moveOutDate).map((date) => {
    const key = createHash("sha256").update(`${listingId}\0${date}`).digest("hex");
    return db.collection("listingDateReservations").doc(key);
  });
}

function isActiveBooking(booking) {
  return ACTIVE_BOOKING_STATUSES.has(booking.status) ||
    booking.status === "pending" ||
    booking.status === "confirmed";
}

function bookingOverlaps(booking, moveInDate, moveOutDate) {
  if (!isActiveBooking(booking)) return false;
  const existingStart = booking.moveInDate || booking.checkInDate || booking.startDate;
  const existingEnd = booking.moveOutDate || booking.checkOutDate || booking.endDate;
  if (typeof existingStart !== "string" || typeof existingEnd !== "string") {
    return true;
  }
  return existingStart < moveOutDate && existingEnd > moveInDate;
}

function bookedUntil(existingDate, moveOutDate) {
  return typeof existingDate === "string" && existingDate > moveOutDate
    ? existingDate
    : moveOutDate;
}

module.exports = {
  reservationRefs,
  isActiveBooking,
  bookingOverlaps,
  bookedUntil,
};
