import { initializeApp, getApps } from "firebase/app";
import { Platform } from "react-native";
import {
  getAuth,
  initializeAuth,
  getReactNativePersistence,
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyB3vkhltdCFPfDX62pJSqkk-gEX_BhPmZE",
  authDomain: "rujal-flatfinder.firebaseapp.com",
  projectId: "rujal-flatfinder",
  storageBucket: "rujal-flatfinder.firebasestorage.app",
  messagingSenderId: "1077002283297",
  appId: "1:1077002283297:web:1ab6c478e6e33780f7b660",
};

const app =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

function initAuth() {
  if (Platform.OS === "web") return getAuth(app);
  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    return getAuth(app);
  }
}

/** Web: plain Firestore. Native: default instance (persistent cache can hang on web). */
function initDb() {
  return getFirestore(app);
}

export const auth = initAuth();
export const db = initDb();

export default app;
