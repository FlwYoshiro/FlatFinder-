import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  doc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../config/firebase";

const bookingsRef = collection(db, "bookings");

export async function createBooking(booking) {
  const docRef = await addDoc(bookingsRef, {
    ...booking,
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function getBookingsByUser(uid) {
  const q = query(bookingsRef, where("userId", "==", uid), orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

function sortBookingsNewestFirst(items) {
  return [...items].sort((a, b) => {
    const ta = a.createdAt?.toMillis?.() ?? (a.createdAt?.seconds ?? 0) * 1000;
    const tb = b.createdAt?.toMillis?.() ?? (b.createdAt?.seconds ?? 0) * 1000;
    return tb - ta;
  });
}

export function subscribeToUserBookings(uid, callback) {
  if (!uid) {
    callback([]);
    return () => {};
  }
  const q = query(bookingsRef, where("userId", "==", uid), orderBy("createdAt", "desc"));
  let unsubFallback = null;
  const unsubPrimary = onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    },
    (err) => {
      console.warn("[subscribeToUserBookings]", err.message);
      const fallbackQ = query(bookingsRef, where("userId", "==", uid));
      unsubFallback = onSnapshot(
        fallbackQ,
        (snap) => {
          callback(sortBookingsNewestFirst(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
        },
        () => callback([])
      );
    }
  );
  return () => {
    unsubPrimary();
    if (unsubFallback) unsubFallback();
  };
}

export async function getAllBookings() {
  const q = query(bookingsRef, orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function subscribeToAllBookings(callback) {
  const q = query(bookingsRef, orderBy("createdAt", "desc"));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export async function updateBookingStatus(bookingId, status) {
  await updateDoc(doc(db, "bookings", bookingId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function getBookingStats() {
  const snap = await getDocs(bookingsRef);
  const bookings = snap.docs.map((d) => d.data());
  const totalRevenue = bookings.reduce((s, b) => s + (Number(b.totalCost) || 0), 0);
  const confirmed = bookings.filter((b) => b.status === "confirmed").length;
  return {
    total: bookings.length,
    confirmed,
    pending: bookings.filter((b) => b.status === "pending").length,
    cancelled: bookings.filter((b) => b.status === "cancelled").length,
    totalRevenue,
  };
}
