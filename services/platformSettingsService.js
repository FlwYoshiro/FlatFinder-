import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../config/firebase";

const settingsRef = doc(db, "platformSettings", "main");

export const DEFAULT_PLATFORM_SETTINGS = Object.freeze({
  listingSubmissionsEnabled: true,
});

function normalizeSettings(data = {}) {
  const enabled = data.listingSubmissionsEnabled;
  return {
    ...DEFAULT_PLATFORM_SETTINGS,
    listingSubmissionsEnabled: enabled === undefined ? true : enabled === true,
  };
}

export async function getPlatformSettings() {
  const snapshot = await getDoc(settingsRef);
  return normalizeSettings(snapshot.exists() ? snapshot.data() : {});
}

export function subscribeToPlatformSettings(onChange, onError) {
  return onSnapshot(
    settingsRef,
    (snapshot) => onChange(normalizeSettings(snapshot.exists() ? snapshot.data() : {})),
    onError
  );
}

export async function updatePlatformSettings(updates) {
  const keys = Object.keys(updates || {});
  if (
    keys.length !== 1 ||
    keys[0] !== "listingSubmissionsEnabled" ||
    typeof updates.listingSubmissionsEnabled !== "boolean"
  ) {
    throw new Error("Invalid platform settings update.");
  }
  await setDoc(settingsRef, {
    ...updates,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}
