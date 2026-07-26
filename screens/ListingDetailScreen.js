import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { auth } from "../config/firebase";
import {
  toggleSaved,
  subscribeToSaved,
  subscribeToListingById,
} from "../services/firestoreService";
import { enrichListing } from "../helpers/listingDisplay";
import { getBookingsForListing } from "../services/bookingService";
import { getSampleListings } from "../data/sampleListings";
import { ListingImage } from "../components/ListingImage";
import { predictRent } from "../services/mlApiService";
import { dealScore } from "../ml/ensemblePredictor";
import { showAlert } from "../helpers/showAlert";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "../components/Button";
import { FavouriteButton } from "../components/SaveButton";
import { colors, radius, spacing } from "../theme";
import { getDistrictByName } from "../config/nepalLocations";

export default function ListingDetailScreen({ route, navigation }) {
  const { listingId, listingPreview } = route.params ?? {};

  const [listing, setListing] = useState(null);
  const [savedIds, setSavedIds] = useState([]);
  const [savePending, setSavePending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [aiPrice, setAiPrice] = useState(null);
  const [deal, setDeal] = useState(null);
  const [blockedUntil, setBlockedUntil] = useState(null);

  const uid = auth.currentUser?.uid;
  const isSaved = savedIds.includes(listingId);

  const applyListing = (raw) => {
    if (!raw) return;
    const enriched = enrichListing(raw);
    setListing(enriched);
    setDeal(dealScore(enriched));
    predictRent(enriched).then(setAiPrice).catch(() => setAiPrice(null));
  };

  useEffect(() => {
    if (listingPreview) {
      applyListing(listingPreview);
      setLoading(false);
      return;
    }
    if (!listingId) {
      setListing(null);
      setLoading(false);
      return;
    }
    if (String(listingId).startsWith("sample-")) {
      const sample = getSampleListings().find((l) => l.id === listingId);
      if (sample) applyListing(sample);
      else setListing(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeToListingById(listingId, (data) => {
      if (data) applyListing(data);
      else setListing(null);
      setLoading(false);
    });
    return unsub;
  }, [listingId, listingPreview]);

  useEffect(() => {
    if (!listing?.id || String(listing.id).startsWith("sample-")) {
      setBlockedUntil(null);
      return;
    }
    let active = true;
    (async () => {
      try {
        const reservations = await getBookingsForListing(listing.id);
        if (!active) return;
        const futureBookings = reservations
          .map((b) => {
            const date = new Date(b.endDate || b.checkOutDate || b.checkInTime);
            return Number.isNaN(date.getTime()) ? null : date;
          })
          .filter((date) => date && date.getTime() > Date.now())
          .sort((a, b) => a.getTime() - b.getTime());
        setBlockedUntil(futureBookings[0] || null);
      } catch {
        if (active) setBlockedUntil(null);
      }
    })();
    return () => {
      active = false;
    };
  }, [listing?.id]);

  useEffect(() => {
    if (!uid) return;
    const unsub = subscribeToSaved(uid, setSavedIds);
    return unsub;
  }, [uid]);

  const handleSave = async () => {
    if (!uid)
      return showAlert("Sign in required", "Please sign in to save listings.");
    if (savePending) return;
    setSavePending(true);
    try {
      await toggleSaved(uid, listingId, isSaved);
    } catch {
      showAlert("Error", "Could not update saved listings.");
    } finally {
      setSavePending(false);
    }
  };

  const handleButtonClick = () => {
    if (!listing.postedByEmail) {
      return showAlert(
        "No contact info",
        "This landlord has not provided a contact email.",
      );
    }
    const subject = encodeURIComponent(`Enquiry: ${listing.title}`);
    const body = encodeURIComponent(
      `Hi,\n\nI am interested in your listing "${listing.title}" in ${listing.address ?? listing.suburb}, ${listing.city}.\n\nCould you please provide more details?\n\nThank you.`,
    );
    Linking.openURL(
      `mailto:${listing.postedByEmail}?subject=${subject}&body=${body}`,
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="small" color="#000" />
      </View>
    );
  }

  if (!listing) {
    return (
      <View style={styles.centered}>
        <Text style={styles.notFoundText}>Listing not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} showsVerticalScrollIndicator={false}>
      <View style={styles.heroWrap}>
        <ListingImage listing={listing} style={styles.heroImage} />
        {listing.isLive && (
          <View style={styles.livePill}>
            <Text style={styles.livePillText}>Live listing</Text>
          </View>
        )}
      </View>

      <View style={styles.content}>
        <View style={styles.titleRow}>
          <View style={styles.titleContainer}>
            <Text style={styles.addressTitle}>{listing.title}</Text>
            <Text style={styles.cityType}>
              {listing.address ?? listing.suburb}, {listing.city} · {listing.type}
            </Text>
          </View>
          <FavouriteButton
            isSaved={isSaved}
            onPress={handleSave}
            style={styles.favouriteBtn}
          />
        </View>

        <View style={styles.priceRow}>
          <Text style={styles.price}>Rs. {listing.price}</Text>
          <Text style={styles.priceUnit}>/mo</Text>
        </View>

        {(aiPrice || deal) && (
          <LinearGradient colors={["#EEF2FF", "#ECFEFF"]} style={styles.aiBox}>
            {aiPrice && (
              <Text style={styles.aiPredicted}>
                AI predicted: Rs. {aiPrice.predicted?.toLocaleString()}/mo
              </Text>
            )}
            {deal && (
              <Text style={styles.aiDeal}>{deal.label} ({deal.diffPercent}% vs market)</Text>
            )}
          </LinearGradient>
        )}

        <View style={styles.statsRow}>
          <View>
            <Text style={styles.statLabel}>Lot size</Text>
            <Text style={styles.statValue}>
              {(listing.area_sqft || listing.areaSqft || "—")} sqft
            </Text>
          </View>
          <View>
            <Text style={styles.statLabel}>Rooms</Text>
            <Text style={styles.statValue}>{listing.rooms}</Text>
          </View>
          <View>
            <Text style={styles.statLabel}>District</Text>
            <Text style={styles.statValue}>{listing.district || listing.city}</Text>
          </View>
        </View>

        {listing.description && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>About</Text>
            <Text style={styles.description}>{listing.description}</Text>
          </View>
        )}

        {listing.tag && (
          <View style={styles.featuresSection}>
            <Text style={styles.sectionLabel}>Features</Text>
            <View style={styles.tagRow}>
              {listing.tag
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean)
                .map((t) => (
                  <View key={t} style={styles.tagBadge}>
                    <Text style={styles.tagText}>{t}</Text>
                  </View>
                ))}
            </View>
          </View>
        )}

        {listing.latitude != null && listing.longitude != null && (
          <TouchableOpacity
            style={styles.mapBtn}
            onPress={() => {
              const d = getDistrictByName(listing.district || listing.city);
              navigation.navigate("Main", {
                screen: "Maps",
                params: {
                  focusLatitude: listing.latitude,
                  focusLongitude: listing.longitude,
                  focusDistrictId: d?.id,
                },
              });
            }}
          >
            <Ionicons name="location-outline" size={16} color="#000000" />
            <Text style={styles.mapBtnText}>VIEW ON MAP</Text>
          </TouchableOpacity>
        )}

      </View>

      <View style={styles.stickyBar}>
        <View>
          <Text style={styles.stickyLabel}>From</Text>
          <Text style={styles.stickyPrice}>Rs.{listing.price?.toLocaleString()}/mo</Text>
        </View>
        <TouchableOpacity
          style={[styles.bookNowBtn, blockedUntil ? styles.bookNowBtnDisabled : null]}
          disabled={Boolean(blockedUntil)}
          onPress={() => {
            if (!blockedUntil) navigation.navigate("Booking", { listing });
          }}
        >
          <Text style={[styles.bookNowText, blockedUntil ? styles.bookNowTextDisabled : null]}>
            {blockedUntil
              ? `Booked until ${blockedUntil.toLocaleDateString()}`
              : "Booking Now"}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  aiBox: { borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  aiPredicted: { fontSize: 15, fontWeight: "700", color: colors.primary },
  aiDeal: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
  },
  notFoundText: {
    fontSize: 14,
    color: "#a1a1aa",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  heroWrap: { position: "relative" },
  heroImage: { width: "100%", height: 288 },
  livePill: {
    position: "absolute",
    top: 12,
    left: 12,
    zIndex: 2,
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  livePillText: { color: "#fff", fontWeight: "800", fontSize: 11 },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  titleContainer: {
    flex: 1,
    paddingRight: 16,
  },
  addressTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "#000000",
    letterSpacing: -0.5,
  },
  cityType: {
    fontSize: 14,
    color: "#a1a1aa",
    marginTop: 4,
  },
  favouriteBtn: {
    paddingTop: 4,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginTop: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f4f4f5",
  },
  price: {
    fontSize: 30,
    fontWeight: "900",
    color: "#000000",
  },
  priceUnit: {
    fontSize: 14,
    color: "#a1a1aa",
    marginLeft: 4,
  },
  statsRow: {
    flexDirection: "row",
    gap: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f4f4f5",
  },
  statLabel: {
    fontSize: 12,
    color: "#a1a1aa",
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  statValue: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#000000",
    marginTop: 4,
  },
  section: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f4f4f5",
  },
  sectionLabel: {
    fontSize: 12,
    color: "#a1a1aa",
    textTransform: "uppercase",
    letterSpacing: 2,
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: "#3f3f46",
    lineHeight: 20,
  },
  featuresSection: {
    paddingVertical: 16,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tagBadge: {
    borderWidth: 1,
    borderColor: "#000000",
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  tagText: {
    fontSize: 12,
    fontWeight: "500",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  mapBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#000000",
    paddingVertical: 14,
    marginBottom: 12,
  },
  mapBtnText: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 2,
    color: "#000000",
  },
  stickyBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    padding: 16,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stickyLabel: { fontSize: 12, color: colors.textMuted },
  stickyPrice: { fontSize: 20, fontWeight: "800", color: colors.text },
  bookNowBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: radius.md,
  },
  bookNowText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
