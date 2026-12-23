import {
  addDoc,
  collection,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  doc,
  where,
} from "firebase/firestore";
import { db } from "../config/firebase";

const inquiriesRef = collection(db, "inquiries");
const reportsRef = collection(db, "reports");

function byNewest(items) {
  return [...items].sort((a, b) => {
    const ta = a.createdAt?.toMillis?.() ?? (a.createdAt?.seconds ?? 0) * 1000;
    const tb = b.createdAt?.toMillis?.() ?? (b.createdAt?.seconds ?? 0) * 1000;
    return tb - ta;
  });
}

export async function createInquiry({ listing, tenant, message }) {
  const text = message.trim();
  if (text.length < 8) {
    throw new Error("Write at least a short message for the owner.");
  }
  if (!listing?.postedBy) {
    throw new Error("This catalog sample has no owner account to contact.");
  }
  if (listing.postedBy === tenant.uid) {
    throw new Error("You cannot inquire on your own listing.");
  }
  const docRef = await addDoc(inquiriesRef, {
    listingId: listing.id,
    listingTitle: listing.title || "Property",
    ownerId: listing.postedBy,
    tenantId: tenant.uid,
    tenantName: tenant.displayName || "",
    tenantEmail: tenant.email || "",
    message: text,
    status: "new",
    reply: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

function subscribeByField(field, uid, callback) {
  if (!uid) {
    callback([]);
    return () => {};
  }
  const q = query(inquiriesRef, where(field, "==", uid));
  return onSnapshot(
    q,
    (snap) => callback(byNewest(snap.docs.map((d) => ({ id: d.id, ...d.data() })))),
    () => callback([])
  );
}

export function subscribeToTenantInquiries(uid, callback) {
  return subscribeByField("tenantId", uid, callback);
}

export function subscribeToOwnerInquiries(uid, callback) {
  return subscribeByField("ownerId", uid, callback);
}

export function subscribeToMyInquiries(uid, callback) {
  if (!uid) {
    callback([]);
    return () => {};
  }
  let incoming = [];
  let outgoing = [];
  const publish = () => {
    const byId = new Map([...incoming, ...outgoing].map((item) => [item.id, item]));
    callback(byNewest([...byId.values()]));
  };
  const unsubscribeIncoming = subscribeToOwnerInquiries(uid, (items) => {
    incoming = items;
    publish();
  });
  const unsubscribeOutgoing = subscribeToTenantInquiries(uid, (items) => {
    outgoing = items;
    publish();
  });
  return () => {
    unsubscribeIncoming();
    unsubscribeOutgoing();
  };
}

export async function replyToInquiry(inquiryId, reply) {
  const text = reply.trim();
  if (!text) throw new Error("Reply cannot be empty.");
  await updateDoc(doc(db, "inquiries", inquiryId), {
    reply: text,
    status: "replied",
    updatedAt: serverTimestamp(),
  });
}

export async function markInquiryRead(inquiryId) {
  await updateDoc(doc(db, "inquiries", inquiryId), {
    status: "read",
    updatedAt: serverTimestamp(),
  });
}

export async function reportListing({ listing, user, reason }) {
  const text = reason.trim();
  if (text.length < 8) throw new Error("Describe the problem in a few words.");
  await addDoc(reportsRef, {
    listingId: listing.id,
    listingTitle: listing.title || "",
    reportedBy: user.uid,
    reason: text,
    status: "open",
    createdAt: serverTimestamp(),
  });
}

export async function updateReportStatus(reportId, status) {
  if (!["resolved", "dismissed"].includes(status)) {
    throw new Error("Invalid report status.");
  }
  await updateDoc(doc(db, "reports", reportId), {
    status,
    reviewedAt: serverTimestamp(),
  });
}

export function subscribeToReports(callback) {
  return onSnapshot(
    reportsRef,
    (snap) => callback(byNewest(snap.docs.map((d) => ({ id: d.id, ...d.data() })))),
    () => callback([])
  );
}
