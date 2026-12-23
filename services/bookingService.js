import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import app, { db } from "../config/firebase";

const bookingsRef = collection(db, "bookings");
const functions = getFunctions(
  app,
  process.env.EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION || "us-central1"
);

export async function createBookingRequest({ listingId, moveInDate, moveOutDate }) {
  const call = httpsCallable(functions, "createBookingRequest");
  return (await call({ listingId, moveInDate, moveOutDate })).data;
}

export async function submitPaymentProof({ bookingId, proofPath }) {
  const call = httpsCallable(functions, "submitPaymentProof");
  return (await call({ bookingId, proofPath })).data;
}

export async function getBookingsByUser(uid) {
  const q = query(bookingsRef, where("userId", "==", uid));
  const snapshot = await getDocs(q);
  return sortBookingsNewestFirst(snapshot.docs.map((document) => ({ id: document.id, ...document.data() })));
}

export function subscribeToUserBookings(uid, callback, onError = () => {}) {
  if (!uid) {
    callback([]);
    return () => {};
  }
  const q = query(bookingsRef, where("userId", "==", uid));
  return onSnapshot(
    q,
    (snapshot) => callback(sortBookingsNewestFirst(
      snapshot.docs.map((document) => ({ id: document.id, ...document.data() }))
    )),
    onError
  );
}

function sortBookingsNewestFirst(items) {
  return [...items].sort((a, b) => {
    const first = a.createdAt?.toMillis?.() ?? (a.createdAt?.seconds || 0) * 1000;
    const second = b.createdAt?.toMillis?.() ?? (b.createdAt?.seconds || 0) * 1000;
    return second - first;
  });
}

export function subscribeToBooking(bookingId, callback, onError = () => {}) {
  if (!bookingId) {
    callback(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, "bookings", bookingId),
    (snapshot) => callback(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null),
    onError
  );
}

export function subscribeToAllBookings(callback, onError) {
  const q = query(bookingsRef, orderBy("createdAt", "desc"));
  return onSnapshot(
    q,
    (snapshot) => callback(sortBookingsNewestFirst(
      snapshot.docs.map((document) => ({ id: document.id, ...document.data() }))
    )),
    onError
  );
}

export async function reviewPayment(bookingId, decision, reason) {
  const call = httpsCallable(functions, "reviewPayment");
  return (await call({ bookingId, decision, reason })).data;
}

export async function confirmBooking(bookingId) {
  const call = httpsCallable(functions, "confirmBooking");
  return (await call({ bookingId })).data;
}
