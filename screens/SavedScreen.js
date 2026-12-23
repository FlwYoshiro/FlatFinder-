import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { auth } from "../config/firebase";
import { subscribeToSaved, getListingById } from "../services/firestoreService";
import { ListingCard } from "../components/ListingCard";
import { GlassCard } from "../components/ui/GlassCard";
import { GradientHeader } from "../components/ui/GradientHeader";
import { enrichListing } from "../helpers/listingDisplay";
import { colors, spacing } from "../theme";
import { showAlert } from "../helpers/showAlert";
import { toggleSaved } from "../services/firestoreService";
import { isAvailableListing, isPublicListing } from "../helpers/roles";

export default function SavedScreen({ navigation }) {
  const user = auth.currentUser;
  const [listings, setListings] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return undefined;
    }
    return subscribeToSaved(user.uid, async (ids) => {
      setSavedIds(ids);
      try {
        const results = await Promise.all(ids.map((id) => getListingById(id)));
        setListings(
          results
            .filter((listing) => listing && !listing.isDemoData && isPublicListing(listing) && isAvailableListing(listing))
            .map((listing, index) => enrichListing(listing, index))
        );
      } catch (error) {
        showAlert("Saved properties unavailable", error.message || "Could not load your saved homes.");
      } finally {
        setLoading(false);
      }
    }, (error) => {
      showAlert("Saved properties unavailable", error.message || "Could not load your saved homes.");
      setLoading(false);
    });
  }, [user?.uid]);

  const handleUnsave = async (listingId) => {
    try {
      await toggleSaved(user.uid, listingId, true);
    } catch (error) {
      showAlert("Could not remove favorite", error.message || "Please try again.");
    }
  };

  return (
    <View style={styles.screen}>
      <GradientHeader title="Saved homes" subtitle={`${listings.length} favorites`} />
      {loading ? (
        <ActivityIndicator style={styles.loader} color={colors.primary} />
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <GlassCard>
              <Text style={styles.emptyTitle}>
                {user ? "Your shortlist starts here" : "Log in to sync your favorites"}
              </Text>
              <Text style={styles.emptyText}>
                {user
                  ? "Tap the heart on a property to save it for later."
                  : "You can browse homes without an account. Sign in when you're ready to save one."}
              </Text>
              {!user ? (
                <TouchableOpacity style={styles.loginButton} onPress={() => navigation.navigate("Login")}>
                  <Text style={styles.loginText}>Log in</Text>
                </TouchableOpacity>
              ) : null}
            </GlassCard>
          }
          renderItem={({ item }) => (
            <ListingCard
              item={item}
              isSaved={savedIds.includes(item.id)}
              onSaveToggle={handleUnsave}
              onPress={() => navigation.navigate("ListingDetail", { listingId: item.id })}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.md, paddingBottom: 120, gap: spacing.sm, flexGrow: 1 },
  loader: { marginTop: 40 },
  emptyTitle: { color: colors.text, fontWeight: "800", fontSize: 18 },
  emptyText: { color: colors.textSecondary, marginTop: 8, lineHeight: 21 },
  loginButton: { backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 12, alignItems: "center", marginTop: 14 },
  loginText: { color: colors.onPrimary, fontWeight: "800" },
});
