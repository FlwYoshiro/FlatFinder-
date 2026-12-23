const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { calculateBookingQuote } = require("../helpers/bookingQuote");
const {
  canSubmitPayment,
  reviewStatus,
  canConfirmBooking,
} = require("./bookingWorkflow");
const {
  reservationRefs,
  bookingOverlaps,
  bookedUntil,
} = require("./bookingReservations");

const app = initializeApp();

const db = getFirestore(app);
const bucket = getStorage(app).bucket();
const MAX_PROOF_BYTES = 10 * 1024 * 1024;
const PROOF_CONTENT_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
function requireUser(request) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sign in to continue.");
  }
  return request.auth.uid;
}

async function requireOperator(request) {
  const uid = requireUser(request);
  if (request.auth.token.operator === true) return uid;
  const userSnapshot = await db.collection("users").doc(uid).get();
  if (userSnapshot.data()?.role !== "admin") {
    throw new HttpsError("permission-denied", "This action is restricted to platform administrators.");
  }
  return uid;
}

function createNotificationRef(uid) {
  return db.collection("notifications").doc(uid).collection("items").doc();
}

function writeNotification(transaction, ref, bookingId, status, title, body) {
  transaction.set(ref, {
    bookingId,
    status,
    title,
    body,
    createdAt: FieldValue.serverTimestamp(),
    read: false,
  });
}

function currentNepalDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function validateBookingRange(moveInDate, moveOutDate, monthlyRent) {
  let quote;
  try {
    quote = calculateBookingQuote(monthlyRent, moveInDate, moveOutDate);
  } catch (error) {
    throw new HttpsError("invalid-argument", error.message);
  }
  const today = currentNepalDate();
  const latestMoveIn = new Date(`${today}T00:00:00.000Z`);
  latestMoveIn.setUTCDate(latestMoveIn.getUTCDate() + 365);
  const latestMoveInDate = latestMoveIn.toISOString().slice(0, 10);
  if (moveInDate < today || moveInDate > latestMoveInDate) {
    throw new HttpsError("invalid-argument", "Move-in must be today or within the next 365 days.");
  }
  return quote;
}

exports.createBookingRequest = onCall(async (request) => {
  const uid = requireUser(request);
  const listingId = request.data?.listingId;
  const moveInDate = request.data?.moveInDate;
  const moveOutDate = request.data?.moveOutDate;
  if (typeof listingId !== "string" || !listingId || listingId.length > 1500) {
    throw new HttpsError("invalid-argument", "A valid property is required.");
  }

  const listingRef = db.collection("listings").doc(listingId);
  const bookingRef = db.collection("bookings").doc();
  let dayReservationRefs;
  try {
    dayReservationRefs = reservationRefs(db, listingId, moveInDate, moveOutDate);
  } catch (error) {
    throw new HttpsError("invalid-argument", error.message);
  }
  const notificationRef = createNotificationRef(uid);
  let bookingData;

  await db.runTransaction(async (transaction) => {
    const listingSnapshot = await transaction.get(listingRef);
    if (!listingSnapshot.exists) {
      throw new HttpsError("not-found", "This property is no longer available.");
    }
    const listing = listingSnapshot.data();
    if ((listing.moderationStatus || "approved") !== "approved" ||
        listing.availability === "unavailable" ||
        listing.available === 0 ||
        listing.isDemoData === true) {
      throw new HttpsError("failed-precondition", "This property is not available to book.");
    }
    const monthlyRent = Number(listing.price);
    if (!Number.isSafeInteger(monthlyRent) || monthlyRent <= 0) {
      throw new HttpsError("failed-precondition", "This property has no valid monthly rent.");
    }
    const quote = validateBookingRange(moveInDate, moveOutDate, monthlyRent);
    const sameListingBookings = await transaction.get(
      db.collection("bookings").where("listingId", "==", listingId)
    );
    if (sameListingBookings.docs.some((document) =>
      bookingOverlaps(document.data(), moveInDate, moveOutDate)
    )) {
      throw new HttpsError("already-exists", "These dates overlap with another booking. Choose different dates.");
    }

    const dayReservations = await transaction.getAll(...dayReservationRefs);
    if (dayReservations.some((reservation) => reservation.exists)) {
      throw new HttpsError("already-exists", "These dates are no longer available. Choose different dates.");
    }

    bookingData = {
      userId: uid,
      listingId,
      listingTitle: String(listing.title || "Rental property").slice(0, 160),
      listingSnapshot: {
        title: String(listing.title || "Rental property").slice(0, 160),
        district: String(listing.district || listing.city || ""),
        city: String(listing.city || listing.district || ""),
        type: String(listing.type || listing.property_type || ""),
        imageUrl: String(listing.imageUrl || ""),
      },
      moveInDate,
      moveOutDate,
      currency: "NPR",
      ...quote,
      status: "Awaiting Payment",
      paymentProofs: [],
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    transaction.create(bookingRef, bookingData);
    dayReservationRefs.forEach((reservationRef, index) => {
      transaction.create(reservationRef, {
        listingId,
        bookingId: bookingRef.id,
        date: new Date(Date.parse(`${moveInDate}T00:00:00.000Z`) + index * 86400000)
          .toISOString()
          .slice(0, 10),
        status: "Awaiting Payment",
        updatedAt: FieldValue.serverTimestamp(),
      });
    });
    writeNotification(
      transaction,
      notificationRef,
      bookingRef.id,
      "Awaiting Payment",
      "Booking request created",
      `Submit the NPR ${quote.advanceAmount.toLocaleString()} advance payment to continue.`
    );
  });

  return {
    bookingId: bookingRef.id,
    status: "Awaiting Payment",
    moveInDate: bookingData.moveInDate,
    moveOutDate: bookingData.moveOutDate,
    monthlyRent: bookingData.monthlyRent,
    nightlyRent: bookingData.nightlyRent,
    stayNights: bookingData.stayNights,
    totalRentalPrice: bookingData.totalRentalPrice,
    advanceAmount: bookingData.advanceAmount,
    remainingBalance: bookingData.remainingBalance,
  };
});

exports.submitPaymentProof = onCall(async (request) => {
  const uid = requireUser(request);
  const bookingId = request.data?.bookingId;
  const proofPath = request.data?.proofPath;
  if (typeof bookingId !== "string" || typeof proofPath !== "string" ||
      !proofPath.startsWith(`payment-proofs/${uid}/${bookingId}/`)) {
    throw new HttpsError("invalid-argument", "A valid payment screenshot is required.");
  }

  const [fileExists] = await bucket.file(proofPath).exists();
  if (!fileExists) {
    throw new HttpsError("failed-precondition", "Upload the payment screenshot before submitting it.");
  }
  const [metadata] = await bucket.file(proofPath).getMetadata();
  const size = Number(metadata.size);
  const custom = metadata.metadata || {};
  if (!PROOF_CONTENT_TYPES.has(metadata.contentType) ||
      !Number.isSafeInteger(size) || size <= 0 || size > MAX_PROOF_BYTES ||
      custom.userId !== uid || custom.bookingId !== bookingId) {
    throw new HttpsError("invalid-argument", "The payment screenshot is invalid or too large.");
  }

  const bookingRef = db.collection("bookings").doc(bookingId);
  const notificationRef = createNotificationRef(uid);
  await db.runTransaction(async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef);
    if (!bookingSnapshot.exists || bookingSnapshot.data().userId !== uid) {
      throw new HttpsError("not-found", "Booking not found.");
    }
    const booking = bookingSnapshot.data();
    if (!canSubmitPayment(booking.status)) {
      throw new HttpsError("failed-precondition", "Payment proof cannot be submitted for this booking status.");
    }
    if (booking.moveOutDate && booking.moveOutDate <= currentNepalDate()) {
      throw new HttpsError("failed-precondition", "These stay dates have passed. Create a new booking request.");
    }
    const monthlyRent = Number(booking.monthlyRent);
    let expectedQuote;
    try {
      if (!Number.isSafeInteger(monthlyRent) || monthlyRent <= 0) {
        throw new Error("Invalid monthly rent.");
      }
      expectedQuote = booking.moveInDate && booking.moveOutDate
        ? calculateBookingQuote(monthlyRent, booking.moveInDate, booking.moveOutDate)
        : {
            totalRentalPrice: monthlyRent,
            advanceAmount: Math.round(monthlyRent * 0.25),
            remainingBalance: monthlyRent - Math.round(monthlyRent * 0.25),
          };
    } catch {
      throw new HttpsError("failed-precondition", "Booking payment dates or amounts failed server validation.");
    }
    if (booking.totalRentalPrice !== expectedQuote.totalRentalPrice ||
      booking.advanceAmount !== expectedQuote.advanceAmount ||
      booking.remainingBalance !== expectedQuote.remainingBalance) {
      throw new HttpsError("failed-precondition", "Booking payment amounts failed server validation.");
    }

    const dayReservationRefs = booking.moveInDate && booking.moveOutDate
      ? reservationRefs(db, booking.listingId, booking.moveInDate, booking.moveOutDate)
      : [];
    const dayReservations = dayReservationRefs.length
      ? await transaction.getAll(...dayReservationRefs)
      : [];
    if (dayReservations.some((reservation) =>
      reservation.exists && reservation.data().bookingId !== bookingId
    )) {
      throw new HttpsError("failed-precondition", "These dates are no longer available. Create a booking for different dates.");
    }

    const submittedAt = Timestamp.now();
    const proof = { path: proofPath, status: "Payment Submitted", submittedAt };
    transaction.update(bookingRef, {
      status: "Payment Submitted",
      paymentProofs: FieldValue.arrayUnion(proof),
      latestPaymentProofPath: proofPath,
      paymentSubmittedAt: FieldValue.serverTimestamp(),
      rejectionReason: FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    dayReservationRefs.forEach((reservationRef) => {
      transaction.set(reservationRef, {
        listingId: booking.listingId,
        bookingId,
        status: "Payment Submitted",
        updatedAt: FieldValue.serverTimestamp(),
      });
    });
    writeNotification(
      transaction,
      notificationRef,
      bookingId,
      "Payment Submitted",
      "Payment submitted",
      "Your payment screenshot is awaiting platform verification."
    );
  });

  return { bookingId, status: "Payment Submitted" };
});

exports.listPaymentReviews = onCall(async (request) => {
  await requireOperator(request);
  const snapshot = await db.collection("bookings")
    .where("status", "in", ["Payment Submitted", "Under Verification"])
    .limit(50)
    .get();

  const payments = await Promise.all(snapshot.docs.map(async (document) => {
    const booking = document.data();
    const proofPath = booking.latestPaymentProofPath;
    let paymentProofUrl = null;
    if (proofPath && proofPath.startsWith(`payment-proofs/${booking.userId}/${document.id}/`)) {
      const [url] = await bucket.file(proofPath).getSignedUrl({
        action: "read",
        expires: Date.now() + 15 * 60 * 1000,
      });
      paymentProofUrl = url;
    }
    return { id: document.id, ...booking, paymentProofUrl };
  }));
  payments.sort((a, b) => {
    const first = a.createdAt?.toMillis?.() || 0;
    const second = b.createdAt?.toMillis?.() || 0;
    return first - second;
  });
  return { payments };
});

exports.reviewPayment = onCall(async (request) => {
  const operatorId = await requireOperator(request);
  const { bookingId, decision, reason } = request.data || {};
  if (typeof bookingId !== "string" ||
      !["start", "verify", "reject"].includes(decision)) {
    throw new HttpsError("invalid-argument", "Choose a valid payment review action.");
  }
  if (decision === "reject" && (typeof reason !== "string" || reason.trim().length < 8)) {
    throw new HttpsError("invalid-argument", "Provide a clear reason for rejecting this payment.");
  }

  const bookingRef = db.collection("bookings").doc(bookingId);
  const notificationRefPromise = db.collection("bookings").doc(bookingId).get();
  const bookingSnapshotForNotification = await notificationRefPromise;
  if (!bookingSnapshotForNotification.exists) {
    throw new HttpsError("not-found", "Booking not found.");
  }
  const userId = bookingSnapshotForNotification.data().userId;
  const notificationRef = createNotificationRef(userId);

  await db.runTransaction(async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef);
    if (!bookingSnapshot.exists) {
      throw new HttpsError("not-found", "Booking not found.");
    }
    const booking = bookingSnapshot.data();
    let nextStatus;
    try {
      nextStatus = reviewStatus(booking.status, decision);
    } catch (error) {
      throw new HttpsError("failed-precondition", error.message);
    }

    const proofPath = booking.latestPaymentProofPath;
    const dayReservationRefs = decision === "reject" && booking.moveInDate && booking.moveOutDate
      ? reservationRefs(db, booking.listingId, booking.moveInDate, booking.moveOutDate)
      : [];
    const dayReservations = dayReservationRefs.length
      ? await transaction.getAll(...dayReservationRefs)
      : [];
    const updatedProofs = (booking.paymentProofs || []).map((proof) =>
      proof.path === proofPath
        ? { ...proof, status: nextStatus, rejectionReason: decision === "reject" ? reason.trim() : null }
        : proof
    );
    transaction.update(bookingRef, {
      status: nextStatus,
      paymentProofs: updatedProofs,
      ...(decision === "reject" ? { rejectionReason: reason.trim() } : {}),
      ...(decision === "verify" ? { paymentVerifiedAt: FieldValue.serverTimestamp() } : {}),
      ...(decision === "start" ? { verificationStartedAt: FieldValue.serverTimestamp() } : {}),
      reviewedBy: operatorId,
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (decision === "reject") {
      dayReservationRefs.forEach((reservationRef, index) => {
        if (dayReservations[index]?.data()?.bookingId === bookingId) {
          transaction.delete(reservationRef);
        }
      });
    }
    writeNotification(
      transaction,
      notificationRef,
      bookingId,
      nextStatus,
      nextStatus === "Rejected" ? "Payment needs attention" : "Payment status updated",
      nextStatus === "Rejected"
        ? `Your payment was rejected: ${reason.trim()}`
        : nextStatus === "Payment Verified"
          ? "Your advance payment was verified. Booking confirmation is still pending."
          : `Your payment is now ${nextStatus.toLowerCase()}.`
    );
  });

  return { bookingId, decision };
});

exports.confirmBooking = onCall(async (request) => {
  const operatorId = await requireOperator(request);
  const bookingId = request.data?.bookingId;
  if (typeof bookingId !== "string") {
    throw new HttpsError("invalid-argument", "A booking is required.");
  }
  const bookingRef = db.collection("bookings").doc(bookingId);
  const snapshot = await bookingRef.get();
  if (!snapshot.exists) {
    throw new HttpsError("not-found", "Booking not found.");
  }
  const booking = snapshot.data();
  const notificationRef = createNotificationRef(booking.userId);

  await db.runTransaction(async (transaction) => {
    const currentSnapshot = await transaction.get(bookingRef);
    if (!currentSnapshot.exists || !canConfirmBooking(currentSnapshot.data().status)) {
      throw new HttpsError("failed-precondition", "Only a verified payment can confirm a booking.");
    }
    const currentBooking = currentSnapshot.data();
    const listingRef = db.collection("listings").doc(currentBooking.listingId);
    const listingSnapshot = await transaction.get(listingRef);
    transaction.update(bookingRef, {
      status: "Booking Confirmed",
      confirmedBy: operatorId,
      confirmedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (listingSnapshot.exists && currentBooking.moveOutDate) {
      transaction.update(listingRef, {
        availability: "booked",
        bookedUntil: bookedUntil(listingSnapshot.data().bookedUntil, currentBooking.moveOutDate),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    writeNotification(
      transaction,
      notificationRef,
      bookingId,
      "Booking Confirmed",
      "Booking confirmed",
      `Your booking for ${booking.listingTitle || "the property"} is confirmed.`
    );
  });

  return { bookingId, status: "Booking Confirmed" };
});
