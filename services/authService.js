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

export async function ensureUserProfile(user, name) {
  const existing = await getUserProfile(user.uid);
  if (!existing) {
    await createUserProfile(user.uid, {
      email: user.email,
      displayName: name || user.displayName || "",
      role: "user",
    });
  }
}

// Sign up
export const registerUser = async (email, password, name) => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(userCredential.user, { displayName: name });
  await ensureUserProfile(userCredential.user, name);
  return userCredential.user;
};

// Login
export const loginUser = async (email, password) => {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  return userCredential.user;
};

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