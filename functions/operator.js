const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
const { reviewStatus, canConfirmBooking } = require("./bookingWorkflow");
const { reservationRefs, bookedUntil } = require("./bookingReservations");

const app = initializeApp();
const auth = getAuth(app);
const db = getFirestore(app);

function paymentBucket() {
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET
    || process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (!bucketName) {
    throw new Error("Set FIREBASE_STORAGE_BUCKET to the Firebase Storage bucket name.");
  }
  return getStorage(app).bucket(bucketName);
}

function usage() {
  console.log(
    "Payment operator commands:\n" +
    "  node functions/operator.js grant <email>\n" +
    "  node functions/operator.js list\n" +
    "  node functions/operator.js start <booking-id>\n" +
    "  node functions/operator.js verify <booking-id>\n" +
    "  node functions/operator.js reject <booking-id> <reason>\n" +
    "  node functions/operator.js confirm <booking-id>\n\n" +
    "Authenticate with Google Application Default Credentials or GOOGLE_APPLICATION_CREDENTIALS.\n" +
    "Set FIREBASE_STORAGE_BUCKET before running the list command."
  );
}

async function requireOperatorAccount() {
  const uid = process.env.FLATFINDER_OPERATOR_UID;
  if (!uid) throw new Error("Set FLATFINDER_OPERATOR_UID to the authenticated operator account UID.");
  const user = await auth.getUser(uid);
  if (user.customClaims?.operator !== true) {
    throw new Error("This Firebase account does not have the operator custom claim.");
  }
  return uid;
}

async function grantOperator(email) {
  if (!email || !email.includes("@")) throw new Error("A valid operator email is required.");
  const user = await auth.getUserByEmail(email);
  await auth.setCustomUserClaims(user.uid, {
    ...(user.customClaims || {}),
    operator: true,
  });
  console.log(`Payment operator access enabled for ${email}. Have them sign in again to refresh their token.`);
}

async function listPayments() {
  await requireOperatorAccount();
  const bucket = paymentBucket();
  const snapshot = await db.collection("bookings")
    .where("status", "in", ["Payment Submitted", "Under Verification"])
    .limit(50)
    .get();
  const payments = [];
  for (const document of snapshot.docs) {
    const booking = document.data();
    let paymentProofUrl = "No payment proof found";
    const path = booking.latestPaymentProofPath;
    if (path && path.startsWith(`payment-proofs/${booking.userId}/${document.id}/`)) {
      [paymentProofUrl] = await bucket.file(path).getSignedUrl({
        action: "read",
        expires: Date.now() + 15 * 60 * 1000,
      });
    }
    payments.push({
      id: document.id,
      status: booking.status,
      userId: booking.userId,
      listingTitle: booking.listingTitle,
      moveInDate: booking.moveInDate,
      moveOutDate: booking.moveOutDate,
      monthlyRent: booking.monthlyRent,
      stayNights: booking.stayNights,
      totalRentalPrice: booking.totalRentalPrice,
      advanceAmount: booking.advanceAmount,
      paymentProofUrl,
      createdAt: booking.createdAt?.toDate?.().toISOString?.() || null,
    });
  }
  payments.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
  if (payments.length) {
    for (const payment of payments) console.log(JSON.stringify(payment, null, 2));
  } else {
    console.log("No payment submissions need review.");
  }
}

async function moveBooking(bookingId, action, reason) {
  const operatorUid = await requireOperatorAccount();
  if (!bookingId) throw new Error("A booking ID is required.");
  const bookingRef = db.collection("bookings").doc(bookingId);
  const snapshot = await bookingRef.get();
  if (!snapshot.exists) throw new Error("Booking not found.");
  const booking = snapshot.data();
  if (action === "reject" && (!reason || reason.trim().length < 8)) {
    throw new Error("A rejection reason of at least 8 characters is required.");
  }
  const nextStatus = action === "confirm"
    ? canConfirmBooking(booking.status) ? "Booking Confirmed" : null
    : reviewStatus(booking.status, action);
  if (!nextStatus) {
    throw new Error(`Cannot confirm a booking in status "${booking.status}".`);
  }

  await db.runTransaction(async (transaction) => {
    const current = await transaction.get(bookingRef);
    if (!current.exists) throw new Error("Booking not found.");
    const currentBooking = current.data();
    const currentStatus = currentBooking.status;
    const currentNextStatus = action === "confirm"
      ? canConfirmBooking(currentStatus) ? "Booking Confirmed" : null
      : reviewStatus(currentStatus, action);
    if (currentNextStatus !== nextStatus) {
      throw new Error("The booking status changed; reload the payment queue and try again.");
    }
    const dayReservationRefs = action === "reject" &&
      currentBooking.moveInDate && currentBooking.moveOutDate
      ? reservationRefs(db, currentBooking.listingId, currentBooking.moveInDate, currentBooking.moveOutDate)
      : [];
    const dayReservations = dayReservationRefs.length
      ? await transaction.getAll(...dayReservationRefs)
      : [];
    const listingRef = action === "confirm"
      ? db.collection("listings").doc(currentBooking.listingId)
      : null;
    const listingSnapshot = listingRef ? await transaction.get(listingRef) : null;

    const updates = {
      status: nextStatus,
      reviewedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (action === "reject") updates.rejectionReason = reason.trim();
    if (action === "verify") updates.paymentVerifiedAt = FieldValue.serverTimestamp();
    if (action === "confirm") updates.confirmedAt = FieldValue.serverTimestamp();
    if (["verify", "reject"].includes(action)) updates.reviewedBy = operatorUid;
    if (action === "confirm") updates.confirmedBy = operatorUid;
    if (["verify", "reject"].includes(action)) {
      updates.paymentProofs = (current.data().paymentProofs || []).map((proof) =>
        proof.path === current.data().latestPaymentProofPath
          ? {
              ...proof,
              status: nextStatus,
              rejectionReason: action === "reject" ? reason.trim() : null,
            }
          : proof
      );
    }
    transaction.update(bookingRef, updates);
    if (action === "reject") {
      dayReservationRefs.forEach((reservationRef, index) => {
        if (dayReservations[index]?.data()?.bookingId === bookingId) {
          transaction.delete(reservationRef);
        }
      });
    }
    if (action === "confirm" && listingSnapshot?.exists && currentBooking.moveOutDate) {
      transaction.update(listingRef, {
        availability: "booked",
        bookedUntil: bookedUntil(listingSnapshot.data().bookedUntil, currentBooking.moveOutDate),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    const notificationRef = db.collection("notifications")
      .doc(booking.userId)
      .collection("items")
      .doc();
    transaction.set(notificationRef, {
      bookingId,
      status: nextStatus,
      title: nextStatus === "Rejected"
        ? "Payment needs attention"
        : nextStatus === "Booking Confirmed"
          ? "Booking confirmed"
          : "Payment status updated",
      body: nextStatus === "Rejected"
        ? `Your payment was rejected: ${reason.trim()}`
        : nextStatus === "Payment Verified"
          ? "Your advance payment was verified. Booking confirmation is still pending."
          : `Your booking is now ${nextStatus.toLowerCase()}.`,
      createdAt: FieldValue.serverTimestamp(),
      read: false,
    });
  });
  console.log(`Booking ${bookingId}: ${booking.status} → ${nextStatus}`);
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === "help") return usage();
  if (command === "grant") return grantOperator(args[0]);
  if (command === "list") return listPayments();
  if (["start", "verify", "confirm"].includes(command)) {
    return moveBooking(args[0], command);
  }
  if (command === "reject") {
    return moveBooking(args[0], command, args.slice(1).join(" "));
  }
  usage();
  throw new Error(`Unknown command: ${command}`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
