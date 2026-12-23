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
import { Listing } from "../models/Listing";
import { User } from "../models/User";

const listingsRef = collection(db, "listings");
const usersRef = collection(db, "users");

const savedRef = (uid) => collection(db, "userSavedListings", uid, "saved");
const asListing = (snapshot) => new Listing({ id: snapshot.id, ...snapshot.data() });

export async function getListings({ maxResults = 20, orderByField = "createdAt" } = {}) {
  const q = query(listingsRef, orderBy(orderByField, "desc"), limit(maxResults));
  const snap = await getDocs(q);
  return snap.docs.map(asListing);
}


export function subscribeToListings(callback, { maxResults = 200 } = {}) {
  const q = query(listingsRef, orderBy("createdAt", "desc"), limit(maxResults));
  return onSnapshot(
    q,
    (snap) => {
      const listings = snap.docs.map(asListing);
      callback(listings);
    },
    (err) => {
      console.warn("[subscribeToListings]", err.message);
      callback([]);
    }
  );
}

export function subscribeToAllListings(callback, onError) {
  return onSnapshot(
    listingsRef,
    (snap) => callback(sortByCreatedAtDesc(
      snap.docs.map(asListing)
    )),
    onError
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
      callback(snap.docs.map(asListing));
    },
    (err) => {
      console.warn("[subscribeToUserListings]", err.message);
      const fallbackQ = query(listingsRef, where("postedBy", "==", uid));
      unsubFallback = onSnapshot(
        fallbackQ,
        (snap) => {
          callback(sortByCreatedAtDesc(snap.docs.map(asListing)));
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
  return snap.docs.map(asListing);
}

export async function getListingById(listingId) {
  const snap = await getDoc(doc(db, "listings", listingId));
  return snap.exists() ? asListing(snap) : null;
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
    (snap) => {
      callback(snap.exists() ? new Listing({ id: snap.id, ...snap.data(), isLive: true }) : null);
    },
    () => callback(null)
  );
}

export async function createListing(listingData) {
  const listing = new Listing(listingData || {});
  if (!listing.ownerUid) {
    throw new Error("A signed-in user is required to create a listing.");
  }
  if (!String(listing.title || "").trim()) {
    throw new Error("A property title is required.");
  }
  const price = Number(listing.price);
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error("Enter a valid monthly asking rent.");
  }
  const docRef = await addDoc(listingsRef, {
    ...listing.toFirestore(),
    price,
    reviewCount: listing.reviewCount ?? 0,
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
    ...new User(profileData).toFirestore(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function getUserProfile(uid) {
  const snap = await getDoc(doc(usersRef, uid));
  return snap.exists() ? new User({ uid: snap.id, ...snap.data() }) : null;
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

export function subscribeToAllUsers(callback, onError) {
  const q = query(usersRef, orderBy("createdAt", "desc"));
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => new User({ uid: d.id, ...d.data() }))),
    (err) => {
      if (onError) {
        onError(err);
        return;
      }
      console.warn("[subscribeToAllUsers]", err.message);
      callback([]);
    }
  );
}

export async function updateUserRole(uid, role) {
  if (!["user", "admin"].includes(role)) {
    throw new Error("Invalid user role.");
  }
  await updateUserProfile(uid, { role });
}

export async function moderateListing(listingId, moderationStatus) {
  if (!["approved", "pending", "rejected"].includes(moderationStatus)) {
    throw new Error("Invalid moderation status.");
  }
  await updateListing(listingId, { moderationStatus });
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