import { getUserProfile } from "./firestoreService";

export async function hasAdminAccess(user) {
  if (!user) return false;
  const [profile, token] = await Promise.all([
    getUserProfile(user.uid),
    user.getIdTokenResult(),
  ]);
  return profile?.role === "admin" || token.claims.operator === true;
}
