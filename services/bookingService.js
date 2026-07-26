import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  doc,
  updateDoc,
  getDoc,
  arrayUnion,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { getListingById, updateListing } from "./firestoreService";

const bookingsRef = collection(db, "bookings");
const ACTIVE_BOOKING_STATUSES = ["confirmed", "pending_verification", "payment_pending", "pending"];

function parseDateField(value) {
  if (!value) return null;
  if (typeof value?.toDate === "function") return value.toDate();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isArchivedBooking(booking) {
  return booking?.status === "cancelled" || booking?.isArchived || Boolean(booking?.archivedAt);
}

function normalizeBookingStatus(status) {
  return status || "pending_verification";
}

function sortBookingsNewestFirst(items) {
  return [...items].sort((a, b) => {
    const ta = a.createdAt?.toMillis?.() ?? (a.createdAt?.seconds ?? 0) * 1000;
    const tb = b.createdAt?.toMillis?.() ?? (b.createdAt?.seconds ?? 0) * 1000;
    return tb - ta;
  });
}

export function periodsOverlap(startA, endA, startB, endB) {
  if (!startA || !endA || !startB || !endB) return false;
  return startA < endB && endA > startB;
}

export async function getBookingsForListing(listingId, { statuses = ACTIVE_BOOKING_STATUSES } = {}) {
  if (!listingId) return [];
  const q = query(bookingsRef, where("listingId", "==", listingId));
  const snap = await getDocs(q);
  const bookings = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return bookings.filter((booking) => {
    if (isArchivedBooking(booking)) return false;
    if (Array.isArray(statuses) && statuses.length > 0) {
      return statuses.includes(booking.status);
    }
    return true;
  });
}

export async function hasBookingConflict(listingId, startDate, endDate, { statuses = ACTIVE_BOOKING_STATUSES } = {}) {
  if (!listingId || !startDate || !endDate) return false;
  const requestedStart = parseDateField(startDate);
  const requestedEnd = parseDateField(endDate);
  if (!requestedStart || !requestedEnd) return false;

  const bookings = await getBookingsForListing(listingId, { statuses });
  return bookings.some((booking) => {
    const existingStart = parseDateField(booking.startDate || booking.checkInDate || booking.checkInTime);
    const existingEnd = parseDateField(booking.endDate || booking.checkOutDate || booking.checkInTime);
    return periodsOverlap(requestedStart, requestedEnd, existingStart, existingEnd);
  });
}

export async function hasActiveBookingForUserAndListing(buyerId, listingId, { excludeBookingId } = {}) {
  if (!buyerId || !listingId) return false;
  const q = query(bookingsRef, where("buyerId", "==", buyerId), where("listingId", "==", listingId));
  const snap = await getDocs(q);
  return snap.docs.some((docSnap) => {
    const booking = { id: docSnap.id, ...docSnap.data() };
    if (booking.id === excludeBookingId) return false;
    return !isArchivedBooking(booking) && ACTIVE_BOOKING_STATUSES.includes(booking.status);
  });
}

export async function createBooking(booking) {
  if (!booking?.listingId || !booking?.buyerId || !booking?.sellerId) {
    throw new Error("Booking requires listing, buyer, and seller details.");
  }
  if (booking.listingId && booking.startDate && booking.endDate) {
    const conflict = await hasBookingConflict(booking.listingId, booking.startDate, booking.endDate);
    if (conflict) {
      throw new Error("Selected dates overlap with an existing booking. Please choose a different period.");
    }
  }
  const existing = await hasActiveBookingForUserAndListing(booking.buyerId, booking.listingId);
  if (existing) {
    throw new Error("You already have a pending booking for this listing.");
  }

  const docRef = await addDoc(bookingsRef, {
    ...booking,
    userId: booking.buyerId ?? booking.userId ?? null,
    buyerId: booking.buyerId,
    sellerId: booking.sellerId,
    buyerName: booking.buyerName ?? null,
    sellerName: booking.sellerName ?? null,
    bookingId: "",
    status: normalizeBookingStatus(booking.status ?? "pending_verification"),
    paymentStatus: booking.paymentStatus ?? "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await updateDoc(docRef, {
    bookingId: docRef.id,
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function submitBookingPayment(bookingId, paymentDetails = {}) {
  if (!bookingId) throw new Error("Missing booking information.");
  await updateDoc(doc(db, "bookings", bookingId), {
    status: "pending_verification",
    paymentStatus: "pending",
    paymentDetails,
    paymentSubmittedAt: serverTimestamp(),
    rejectionReason: null,
    updatedAt: serverTimestamp(),
  });
}

export async function confirmBookingPayment(bookingId, paymentDetails = {}) {
  const bookingRef = doc(db, "bookings", bookingId);
  const bookingSnap = await getDoc(bookingRef);
  const booking = bookingSnap.exists() ? { id: bookingSnap.id, ...bookingSnap.data() } : null;
  if (!booking) throw new Error("Booking not found.");

  if (booking.listingId) {
    const startDate = booking.startDate || booking.checkInDate || null;
    const endDate = booking.endDate || booking.checkOutDate || null;
    const bookedRange = {
      bookingId,
      buyerId: booking.buyerId || booking.userId || null,
      startDate,
      endDate,
      checkInDate: booking.checkInDate || startDate,
      checkOutDate: booking.checkOutDate || endDate,
      status: "confirmed",
    };

    try {
      const listing = await getListingById(booking.listingId);
      const updates = {
        bookedDateRanges: arrayUnion(bookedRange),
      };
      if (listing?.available != null) {
        updates.available = Math.max(0, Number(listing.available) - 1);
      }
      await updateListing(booking.listingId, updates);
    } catch (err) {
      console.warn("[confirmBookingPayment] listing booked range update failed", err.message);
    }
  }

  await updateDoc(doc(db, "bookings", bookingId), {
    status: "confirmed",
    paymentStatus: "confirmed",
    paymentDetails: {
      ...(booking.paymentDetails || {}),
      ...paymentDetails,
    },
    paymentConfirmedAt: serverTimestamp(),
    paymentReviewedAt: serverTimestamp(),
    rejectionReason: null,
    updatedAt: serverTimestamp(),
  });
}

export async function reviewBookingPayment(bookingId, status, reviewDetails = {}) {
  if (status === "confirmed") {
    await confirmBookingPayment(bookingId, {
      reviewedBy: reviewDetails.reviewedBy || null,
      reviewedAtClient: new Date().toISOString(),
    });
    return;
  }

  const normalizedStatus = status === "rejected" ? "rejected" : status;
  await updateDoc(doc(db, "bookings", bookingId), {
    status: normalizedStatus,
    paymentStatus: normalizedStatus === "rejected" ? "rejected" : normalizedStatus,
    reviewDetails,
    rejectionReason: reviewDetails.reason || "",
    reviewedAt: serverTimestamp(),
    paymentReviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function getBookingsByUser(uid) {
  if (!uid) return [];
  const q = query(bookingsRef, where("buyerId", "==", uid));
  const snap = await getDocs(q);
  return sortBookingsNewestFirst(snap.docs.map((d) => ({ id: d.id, ...d.data() }))).filter((booking) => !isArchivedBooking(booking));
}

export function subscribeToUserBookings(uid, callback) {
  if (!uid) {
    callback([]);
    return () => {};
  }

  const q = query(bookingsRef, where("buyerId", "==", uid));
  return onSnapshot(
    q,
    (snap) => {
      const bookings = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((booking) => !isArchivedBooking(booking));
      callback(sortBookingsNewestFirst(bookings));
    },
    (err) => {
      console.warn("[subscribeToUserBookings]", err.message);
      callback([]);
    }
  );
}

export function subscribeToSellerBookings(sellerId, callback) {
  if (!sellerId) {
    callback([]);
    return () => {};
  }

  const q = query(bookingsRef, where("sellerId", "==", sellerId));
  return onSnapshot(
    q,
    (snap) => {
      const bookings = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((booking) => !isArchivedBooking(booking));
      callback(sortBookingsNewestFirst(bookings));
    },
    (err) => {
      console.warn("[subscribeToSellerBookings]", err.message);
      callback([]);
    }
  );
}

export async function getAllBookings() {
  const snap = await getDocs(bookingsRef);
  return sortBookingsNewestFirst(snap.docs.map((d) => ({ id: d.id, ...d.data() }))).filter((booking) => !isArchivedBooking(booking));
}

export function subscribeToAllBookings(callback) {
  return onSnapshot(bookingsRef, (snap) => {
    const bookings = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((booking) => !isArchivedBooking(booking));
    callback(sortBookingsNewestFirst(bookings));
  });
}

export async function updateBookingStatus(bookingId, status, extraUpdates = {}) {
  await updateDoc(doc(db, "bookings", bookingId), {
    status,
    ...extraUpdates,
    updatedAt: serverTimestamp(),
  });
}

export async function cancelBooking(bookingId, { cancelledBy = "buyer", reason = "Cancelled by user" } = {}) {
  const bookingRef = doc(db, "bookings", bookingId);
  const existingSnap = await getDoc(bookingRef);
  const booking = existingSnap.exists() ? existingSnap.data() : null;
  if (booking?.listingId) {
    try {
      const listing = await getListingById(booking.listingId);
      if (booking.status === "confirmed" && listing?.available != null) {
        await updateListing(booking.listingId, {
          available: Number(listing.available) + 1,
        });
      }
    } catch (err) {
      console.warn("[cancelBooking] availability restore failed", err.message);
    }
  }

  await updateDoc(bookingRef, {
    status: "cancelled",
    cancelledAt: serverTimestamp(),
    cancelledBy,
    cancellationReason: reason,
    isArchived: true,
    updatedAt: serverTimestamp(),
  });
}

export async function getBookingStats() {
  const snap = await getDocs(bookingsRef);
  const bookings = snap.docs.map((d) => d.data()).filter((booking) => !isArchivedBooking(booking));

  const confirmed = bookings.filter((b) => b.status === "confirmed").length;
  const pending = bookings.filter((b) => b.status === "pending_verification" || b.status === "payment_pending" || b.status === "pending" || b.status === "rejected").length;
  const cancelled = bookings.filter((b) => b.status === "cancelled").length;

  const confirmedRevenue = bookings.reduce(
    (sum, b) => sum + ((b.status === "confirmed" ? Number(b.totalCost) : 0) || 0),
    0
  );
  const pendingRevenue = bookings.reduce(
    (sum, b) => sum + (((b.status === "pending_verification" || b.status === "payment_pending" || b.status === "pending" || b.status === "rejected") ? Number(b.totalCost) : 0) || 0),
    0
  );
  const totalRevenue = confirmedRevenue + pendingRevenue;

  const revenueByMonth = bookings.reduce((acc, b) => {
    if (!(b.status === "confirmed" || b.status === "pending_verification" || b.status === "payment_pending" || b.status === "pending" || b.status === "rejected")) {
      return acc;
    }

    const rawDate = b.checkInDate || b.startDate || b.createdAt;
    let date = null;
    if (rawDate?.toDate) {
      date = rawDate.toDate();
    } else if (typeof rawDate === "string" || typeof rawDate === "number") {
      date = new Date(rawDate);
    }
    if (!date || Number.isNaN(date.getTime())) {
      return acc;
    }

    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    acc[monthKey] = (acc[monthKey] || 0) + (Number(b.totalCost) || 0);
    return acc;
  }, {});

  const revenueByMonthArray = Object.entries(revenueByMonth)
    .sort(([a], [b]) => (a > b ? 1 : a < b ? -1 : 0))
    .map(([monthKey, revenue]) => {
      const [year, month] = monthKey.split("-");
      return {
        month: `${month}/${year}`,
        revenue: Math.round(revenue),
      };
    });

  return {
    total: bookings.length,
    confirmed,
    pending,
    cancelled,
    totalRevenue,
    confirmedRevenue,
    pendingRevenue,
    revenueByMonth: revenueByMonthArray,
  };
}
