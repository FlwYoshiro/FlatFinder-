import { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "../config/firebase";
import { deleteListing } from "../services/firestoreService";
import { subscribeToMyLiveListings } from "../services/liveListingsService";
import { GradientHeader } from "../components/ui/GradientHeader";
import { ListingImage } from "../components/ListingImage";
import { showAlert } from "../helpers/showAlert";
import { colors, spacing, radius } from "../theme";
import { EmptyState, LoadingSkeleton, SectionHeader } from "../components/ui/DashboardComponents";

export default function MyListingsScreen({ navigation }) {
  const uid = auth.currentUser?.uid;
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setLoading(false);
      return;
    }
    const unsub = subscribeToMyLiveListings(uid, (data) => {
      setListings(data);
      setLoading(false);
    });
    return unsub;
  }, [uid]);

  const handleDelete = (listingId, title) => {
    showAlert(
      "Delete listing",
      `Remove "${title}"? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteListing(listingId);
            } catch (error) {
              showAlert("Delete failed", error.message || "Could not delete the listing.");
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <GradientHeader
        title="My listings"
        subtitle={`${listings.length} posted · live updates`}
        onBack={() => navigation.goBack()}
      />
      <View style={styles.toolbar}>
        <SectionHeader
          title="Active inventory"
          subtitle={`${listings.length} live property${listings.length === 1 ? "" : "ies"}`}
          actionLabel="+ Add property"
          onAction={() => navigation.navigate("AddItem")}
        />
      </View>

      {loading ? (
        <View style={{ padding: spacing.lg }}><LoadingSkeleton rows={4} /></View>
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              icon="home-outline"
              title="No properties published"
              subtitle="Create your first listing to make it visible in search and maps."
              actionLabel="Create listing"
              onAction={() => navigation.navigate("AddItem")}
            />
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <ListingImage listing={item} style={styles.thumb} />
              <TouchableOpacity
                style={styles.info}
                onPress={() => navigation.navigate("EditListing", { listing: item })}
              >
                <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.cardMeta}>
                  Rs.{item.price?.toLocaleString()}/mo · {item.district || item.city}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(item.id, item.title)}>
                <Ionicons name="trash-outline" size={22} color={colors.danger} />
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  toolbar: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  hint: {
    fontSize: 12,
    color: colors.textMuted,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.sm,
    marginBottom: 8,
  },
  list: { padding: spacing.lg },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 10,
    marginBottom: 10,
    gap: 10,
  },
  thumb: { width: 72, height: 72, borderRadius: radius.md },
  info: { flex: 1 },
  cardTitle: { fontWeight: "700", fontSize: 15 },
  cardMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40 },
});
