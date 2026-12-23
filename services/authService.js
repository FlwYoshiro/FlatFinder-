import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from "firebase/auth";
import { auth } from "../config/firebase";
import { createUserProfile, deleteUserData, getUserProfile } from "./firestoreService";
import { User } from "../models/User";
import { hasAdminAccess } from "./adminAccessService";

const DEVELOPMENT_ADMIN_EMAIL = "admin@flatfinder.local";
export const ADMIN_LOGIN_EMAIL =
  process.env.EXPO_PUBLIC_ADMIN_LOGIN_EMAIL ||
  (process.env.NODE_ENV !== "production" ? DEVELOPMENT_ADMIN_EMAIL : "");

export async function ensureUserProfile(user, name) {
  const existing = await getUserProfile(user.uid);
  if (!existing) {
    await createUserProfile(user.uid, new User({
      email: user.email,
      displayName: name || user.displayName || "",
      role: "user",
    }).toFirestore());
  }
}

// Sign up
export const registerUser = async (email, password, name) => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(userCredential.user, { displayName: name });
  await createUserProfile(userCredential.user.uid, new User({
    email: userCredential.user.email,
    displayName: name || "",
    role: "user",
  }).toFirestore());
  return userCredential.user;
};

// Login
export const loginUser = async (email, password) => {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  return userCredential.user;
};

export async function loginAdmin(username, password) {
  if (String(username || "").trim().toLowerCase() !== "admin") {
    throw new Error("Use the administrator username provided for this project.");
  }
  if (!ADMIN_LOGIN_EMAIL) {
    throw new Error("Admin sign-in is not configured for production. Set EXPO_PUBLIC_ADMIN_LOGIN_EMAIL.");
  }

  let user;
  try {
    user = await loginUser(ADMIN_LOGIN_EMAIL, password);
  } catch (error) {
    if (["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"].includes(error.code)) {
      throw new Error(
        `Firebase could not verify this admin account. Create ${ADMIN_LOGIN_EMAIL} in Firebase Authentication with this password, then grant it the operator claim.`
      );
    }
    throw error;
  }
  try {
    if (!(await hasAdminAccess(user))) {
      await signOut(auth);
      throw new Error("This account is not authorized to access the admin panel.");
    }
    return user;
  } catch (error) {
    if (auth.currentUser?.uid === user.uid) {
      await signOut(auth);
    }
    throw error;
  }
}

// Logout
export const logoutUser = async () => {
  await signOut(auth);
};

// Delete account — re-authenticates first, then wipes Firestore data, then deletes auth user
export const deleteUserAccount = async (password) => {
  const user = auth.currentUser;
  const credential = EmailAuthProvider.credential(user.email, password);
  await reauthenticateWithCredential(user, credential);
  await deleteUserData(user.uid);
  await deleteUser(user);
};