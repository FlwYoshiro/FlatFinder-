import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { GradientHeader } from "../components/ui/GradientHeader";
import { ListingCard } from "../components/ListingCard";
import { colors, spacing, radius, shadows } from "../theme";
import { auth } from "../config/firebase";
import {
  subscribeToSaved,
  getListingById,
  toggleSaved,
} from "../services/firestoreService";
import { hasAdminAccess } from "../services/adminAccessService";
import { enrichListing } from "../helpers/listingDisplay";
import { GlassCard } from "../components/ui/GlassCard";
import { showAlert } from "../helpers/showAlert";

function ProfileMenuItem({ icon, label, subtitle, onPress, accent }) {
  return (
    <TouchableOpacity
      style={[styles.menuItem, shadows.card]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={[styles.menuIcon, accent && styles.menuIconAccent]}>
        <Ionicons name={icon} size={22} color={accent ? "#fff" : colors.primary} />
      </View>
      <View style={styles.menuText}>
        <Text style={styles.menuLabel}>{label}</Text>
        {subtitle ? <Text style={styles.menuSub}>{subtitle}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </TouchableOpacity>
  );
}

export default function ProfileScreen() {
  const navigation = useNavigation();
  const user = auth.currentUser;

  const [savedListings, setSavedListings] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    if (!user) {
      setIsAdmin(false);
      return undefined;
    }
    hasAdminAccess(user)
      .then((allowed) => { if (active) setIsAdmin(allowed); })
      .catch((error) => {
        if (active) showAlert("Admin tools unavailable", error.message || "Could not verify account permissions.");
      });
    return () => { active = false; };
  }, [user?.uid]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      setSavedListings([]);
      setSavedIds([]);
      return undefined;
    }

    const unsub = subscribeToSaved(user.uid, async (ids) => {
      setSavedIds(ids);

      if (ids.length === 0) {
        setSavedListings([]);
        setLoading(false);
        return;
      }

      const results = await Promise.all(
        ids.map(async (id) => {
          if (String(id).startsWith("sample-")) return null;
          return getListingById(id).catch(() => null);
        })
      );

      setSavedListings(results.filter(Boolean).map((l, i) => enrichListing(l, i)));
      setLoading(false);
    });

    return unsub;
  }, [user?.uid]);

  const handleSaveToggle = useCallback(
    async (listingId, currentlySaved) => {
      if (user) await toggleSaved(user.uid, listingId, currentlySaved);
    },
    [user?.uid]
  );

  const initials = (user?.displayName || user?.email || "?")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const menuItems = user ? [
    ...(isAdmin ? [
      { label: "Admin dashboard", subtitle: "Manage users, bookings, reports and properties", icon: "shield-checkmark-outline", screen: "AdminDashboard" },
    ] : []),
    { label: "My listings", subtitle: "Manage properties you have posted", icon: "business-outline", screen: "MyListings" },
    { label: "List a property", subtitle: "Add a home and estimate monthly rent", icon: "add-circle-outline", screen: "AddItem" },
    { label: "Messages", subtitle: "Buyer and seller conversations", icon: "chatbubbles-outline", screen: "Inquiries" },
    { label: "Price predictor", subtitle: "Estimate rent from property details", icon: "calculator-outline", screen: "MLInsights" },
    { label: "Market analytics", subtitle: "Explore listing and rent graphs", icon: "stats-chart-outline", screen: "Analytics" },
    { label: "My bookings", subtitle: "Payment and reservation status", icon: "calendar-outline", screen: "Bookings" },
    { label: "Notifications", subtitle: "Booking and payment updates", icon: "notifications-outline", screen: "Notifications" },
    {
      label: "Edit profile",
      subtitle: "Name & account",
      icon: "create-outline",
      screen: "EditProfile",
    },
    {
      label: "Settings",
      subtitle: "Logout & preferences",
      icon: "settings-outline",
      screen: "Settings",
    },
  ] : [];

  return (
    <View style={styles.screen}>
      <GradientHeader title="Profile" subtitle={user?.email} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <GlassCard style={styles.userCard} contentStyle={styles.userCardContent}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user?.displayName || "Guest"}</Text>
            <Text style={styles.userEmail}>{user?.email}</Text>
            <Text style={styles.savedCount}>
              {savedListings.length} saved {savedListings.length === 1 ? "listing" : "listings"}
            </Text>
          </View>
        </GlassCard>

        {!user ? (
          <GlassCard style={styles.guestCard}>
            <Text style={styles.menuLabel}>Save homes and track your bookings</Text>
            <Text style={styles.menuSub}>Sign in to sync favorites, payment history, and status updates.</Text>
            <TouchableOpacity style={styles.signInButton} onPress={() => navigation.navigate("Login")}>
              <Text style={styles.signInText}>Log in</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.createAccount} onPress={() => navigation.navigate("Signup")}>
              <Text style={styles.footerLink}>Create an account</Text>
            </TouchableOpacity>
          </GlassCard>
        ) : null}

        {user ? <Text style={styles.sectionLabel}>Your account</Text> : null}
        {menuItems.map((m) => (
          <ProfileMenuItem
            key={m.screen}
            icon={m.icon}
            label={m.label}
            subtitle={m.subtitle}
            accent={m.accent}
            onPress={() => navigation.navigate(m.screen)}
          />
        ))}

        {user ? <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>Saved listings</Text>
          {!loading && (
            <Text style={styles.sectionCount}>{savedListings.length}</Text>
          )}
        </View> : null}

        {!user ? null : loading ? (
          <ActivityIndicator style={styles.loader} color={colors.primary} />
        ) : savedListings.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="heart-outline" size={32} color={colors.textMuted} />
            <Text style={styles.emptyText}>No saved listings yet</Text>
            <Text style={styles.emptyHint}>Tap the heart on Home to save properties</Text>
          </View>
        ) : (
          savedListings.map((item) => (
            <ListingCard
              key={item.id}
              item={item}
              isSaved={savedIds.includes(item.id)}
              onSaveToggle={handleSaveToggle}
              onPress={() =>
                navigation.navigate("ListingDetail", {
                  listingId: item.id,
                  listingPreview: item.isSample ? item : undefined,
                })
              }
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: 40 },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    gap: 16,
  },
  userCardContent: { flexDirection: "row", alignItems: "center", gap: 16 },
  guestCard: { marginBottom: spacing.md },
  signInButton: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 13, alignItems: "center", marginTop: spacing.md },
  signInText: { color: colors.onPrimary, fontWeight: "800" },
  createAccount: { alignItems: "center", paddingVertical: 13 },
  footerLink: { color: colors.primary, fontWeight: "800" },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 22, fontWeight: "800", color: colors.onPrimary },
  userInfo: { flex: 1 },
  userName: { fontSize: 20, fontWeight: "800", color: colors.text },
  userEmail: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  savedCount: { fontSize: 12, color: colors.primary, fontWeight: "700", marginTop: 6 },
  sectionLabel: {
    fontSize: 11,
    color: colors.textMuted,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    fontWeight: "700",
    marginBottom: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.lg,
    marginBottom: 10,
  },
  sectionCount: { fontSize: 12, fontWeight: "700", color: colors.primary },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    padding: 14,
    borderRadius: radius.md,
    marginBottom: 8,
    gap: 12,
  },
  menuIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  menuIconAccent: { backgroundColor: colors.primary },
  menuText: { flex: 1 },
  menuLabel: { fontSize: 16, fontWeight: "700", color: colors.text },
  menuSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  loader: { marginVertical: 24 },
  emptyBox: {
    alignItems: "center",
    paddingVertical: 40,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    gap: 8,
  },
  emptyText: { fontSize: 14, fontWeight: "700", color: colors.textSecondary },
  emptyHint: { fontSize: 12, color: colors.textMuted, textAlign: "center", paddingHorizontal: 24 },
});
