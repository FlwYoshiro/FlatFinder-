import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { sanitizePaymentMethods, ensureListingDefaults } from "../helpers/listingDefaults";

const listingsRef = collection(db, "listings");
const usersRef = collection(db, "users");

const savedRef = (uid) => collection(db, "userSavedListings", uid, "saved");

export async function getListings({ maxResults = 20, orderByField = "createdAt" } = {}) {
  const q = query(listingsRef, orderBy(orderByField, "desc"), limit(maxResults));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}


export function subscribeToListings(callback, { maxResults = 200 } = {}) {
  const q = query(listingsRef, orderBy("createdAt", "desc"), limit(maxResults));
  return onSnapshot(
    q,
    (snap) => {
      const listings = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(listings);
    },
    (err) => {
      console.warn("[subscribeToListings]", err.message);
      callback([]);
    }
  );
}

function sortByCreatedAtDesc(items) {
  return [...items].sort((a, b) => {
    const ta = a.createdAt?.toMillis?.() ?? (a.createdAt?.seconds ?? 0) * 1000;
    const tb = b.createdAt?.toMillis?.() ?? (b.createdAt?.seconds ?? 0) * 1000;
    return tb - ta;
  });
}

/** Live updates for a single user's posted listings */
export function subscribeToUserListings(uid, callback) {
  const q = query(
    listingsRef,
    where("postedBy", "==", uid),
    orderBy("createdAt", "desc")
  );
  let unsubFallback = null;
  const unsubPrimary = onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    },
    (err) => {
      console.warn("[subscribeToUserListings]", err.message);
      const fallbackQ = query(listingsRef, where("postedBy", "==", uid));
      unsubFallback = onSnapshot(
        fallbackQ,
        (snap) => {
          callback(sortByCreatedAtDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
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

export async function getListingsByUser(uid) {
  const q = query(listingsRef, where("postedBy", "==", uid));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getListingById(listingId) {
  const snap = await getDoc(doc(db, "listings", listingId));
  if (!snap.exists()) return null;
  const data = { id: snap.id, ...snap.data() };
  try {
    const safe = ensureListingDefaults(data);
    // if DB missing payment methods or postedBy, persist sanitized defaults
    const needsUpdate = (!Array.isArray(data.paymentMethods) || data.paymentMethods.length === 0) || !data.postedBy || !data.postedByEmail;
    if (needsUpdate) {
      await updateDoc(doc(db, "listings", listingId), {
        paymentMethods: sanitizePaymentMethods(safe.paymentMethods),
        postedBy: safe.postedBy,
        postedByEmail: safe.postedByEmail,
        postedByName: safe.postedByName,
        updatedAt: serverTimestamp(),
      });
      return { ...safe };
    }
  } catch (err) {
    console.warn("[getListingById] ensure defaults failed", err?.message);
  }
  return data;
}

/** Live updates for a single listing (detail screen refreshes after edits). */
export function subscribeToListingById(listingId, callback) {
  if (!listingId) {
    callback(null);
    return () => {};
  }
  if (String(listingId).startsWith("sample-")) {
    callback(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, "listings", listingId),
    async (snap) => {
      if (!snap.exists()) return callback(null);
      const data = { id: snap.id, ...snap.data(), isLive: true };
      try {
        const safe = ensureListingDefaults(data);
        const needsUpdate = (!Array.isArray(data.paymentMethods) || data.paymentMethods.length === 0) || !data.postedBy || !data.postedByEmail;
        if (needsUpdate) {
          await updateDoc(doc(db, "listings", listingId), {
            paymentMethods: sanitizePaymentMethods(safe.paymentMethods),
            postedBy: safe.postedBy,
            postedByEmail: safe.postedByEmail,
            postedByName: safe.postedByName,
            updatedAt: serverTimestamp(),
          });
          return callback(safe);
        }
      } catch (err) {
        console.warn("[subscribeToListingById] ensure defaults failed", err?.message);
      }
      callback(data);
    },
    () => callback(null)
  );
}

export async function createListing(listingData) {
  const docRef = await addDoc(listingsRef, {
    ...listingData,
    paymentMethods: sanitizePaymentMethods(listingData.paymentMethods),
    reviewCount: listingData.reviewCount ?? 0,
    rating: listingData.rating ?? 4.2,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateListing(listingId, updates) {
  await updateDoc(doc(db, "listings", listingId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteListing(listingId) {
  await deleteDoc(doc(db, "listings", listingId));
}

export async function createUserProfile(uid, profileData) {
  await setDoc(doc(usersRef, uid), {
    ...profileData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function getUserProfile(uid) {
  const snap = await getDoc(doc(usersRef, uid));
  return snap.exists() ? { uid: snap.id, ...snap.data() } : null;
}

export async function updateUserProfile(uid, updates) {
  await updateDoc(doc(usersRef, uid), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function getSavedListingIds(uid) {
  const snap = await getDocs(savedRef(uid));
  return snap.docs.map((d) => d.id);
}

export function subscribeToSaved(uid, callback) {
  return onSnapshot(savedRef(uid), (snap) => {
    callback(snap.docs.map((d) => d.id));
  });
}

export async function saveListing(uid, listingId) {
  await setDoc(doc(db, "userSavedListings", uid, "saved", listingId), {
    savedAt: serverTimestamp(),
  });
}

export async function unsaveListing(uid, listingId) {
  await deleteDoc(doc(db, "userSavedListings", uid, "saved", listingId));
}

export async function toggleSaved(uid, listingId, currentlySaved) {
  if (currentlySaved) {
    await unsaveListing(uid, listingId);
    return false;
  } else {
    await saveListing(uid, listingId);
    return true;
  }
}

export async function deleteUserData(uid) {
  // Delete all saved listing docs
  const savedSnap = await getDocs(savedRef(uid));
  await Promise.all(savedSnap.docs.map((d) => deleteDoc(d.ref)));

  // Delete user profile doc
  await deleteDoc(doc(usersRef, uid));
}