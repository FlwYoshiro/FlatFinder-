import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
} from "firebase/auth";
import { Platform } from "react-native";
import { auth } from "../config/firebase";
import { ensureUserProfile } from "./authService";

// Required for expo-auth-session to work on native
WebBrowser.maybeCompleteAuthSession();

// WEB Client ID is taken from firebase
// IOS Client ID is same in both firebase and google cloud console
export const GOOGLE_WEB_CLIENT_ID = "707148671761-843n7a7q2hnpjmclrb5i8dle1khgnpbj.apps.googleusercontent.com";
export const GOOGLE_IOS_CLIENT_ID = "707148671761-0gbes4dnq08el9ldqdm487l7qq1vjt51.apps.googleusercontent.com";
export const GOOGLE_ANDROID_CLIENT_ID = "707148671761-0gbes4dnq08el9ldqdm487l7qq1vjt51.apps.googleusercontent.com";

// Google sign in for web using popup
export const handleWebSignin = async () => {
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  await ensureUserProfile(result.user, result.user.displayName);
  return result.user;
};

// Handle sign in result from promptAsync
const handleNativeSignIn = async (result) => {
  if (result?.type !== "success") return null;

  const { id_token } = result.params;
  const credential = GoogleAuthProvider.credential(id_token);
  const { user } = await signInWithCredential(auth, credential);
  await ensureUserProfile(user, user.displayName);
  return user;
};

// Google sign in for native using expo-auth-session
export const useGoogleAuth = () => {
  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    iosClientId: GOOGLE_IOS_CLIENT_ID,
    androidClientId: GOOGLE_ANDROID_CLIENT_ID
  });

  const signInWithGoogle = async () => {
    if (Platform.OS === "web") {
      return await handleWebSignin();
    }

    const result = await promptAsync();
    return await handleNativeSignIn(result);
  };

  return { request, signInWithGoogle };
};
