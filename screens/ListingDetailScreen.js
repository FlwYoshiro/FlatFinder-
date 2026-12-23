import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { auth } from "../config/firebase";
import {
  toggleSaved,
  subscribeToSaved,
  subscribeToListingById,
} from "../services/firestoreService";
import { enrichListing } from "../helpers/listingDisplay";
import { ListingImage } from "../components/ListingImage";
import { showAlert } from "../helpers/showAlert";
import { isAvailableListing } from "../helpers/roles";
import { Ionicons } from "@expo/vector-icons";
import { FavouriteButton } from "../components/SaveButton";
import { colors, radius, spacing } from "../theme";
import { getDistrictByName } from "../config/nepalLocations";

export default function ListingDetailScreen({ route, navigation }) {
  const { listingId, listingPreview } = route.params ?? {};

  const [listing, setListing] = useState(null);
  const [savedIds, setSavedIds] = useState([]);
  const [savePending, setSavePending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [photoIndex, setPhotoIndex] = useState(0);

  const uid = auth.currentUser?.uid;
  const isSaved = savedIds.includes(listingId);

  const applyListing = (raw) => {
    if (!raw) return;
    const enriched = enrichListing(raw);
    setListing(enriched);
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
      setListing(null);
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

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="small" color={colors.primary} />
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

  const gallery = [
    listing.imageUrl || listing.image || listing.photoUrl,
    ...(Array.isArray(listing.images) ? listing.images : []),
  ].filter((photo, index, photos) => typeof photo === "string" && photos.indexOf(photo) === index);
  const amenities = Array.isArray(listing.amenities)
    ? listing.amenities
    : String(listing.amenities || listing.tag || "").split(/[,|]/);
  const available = isAvailableListing(listing);
  const canRequestBooking = listing.availability !== "unavailable" && listing.available !== 0;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const bookedUntilLabel = listing.availability === "booked" &&
    typeof listing.bookedUntil === "string" &&
    listing.bookedUntil > today
    ? new Date(`${listing.bookedUntil}T00:00:00`).toLocaleDateString(undefined, {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <ScrollView style={styles.screen} showsVerticalScrollIndicator={false}>
      <View style={styles.heroWrap}>
        <ListingImage
          listing={{ ...listing, imageUrl: gallery[photoIndex] || null, image: gallery[photoIndex] || null }}
          style={styles.heroImage}
        />
        {listing.isLive && (
          <View style={styles.livePill}>
            <Text style={styles.livePillText}>Live listing</Text>
          </View>
        )}
        {listing.isSample && (
          <View style={[styles.livePill, styles.demoPill]}>
            <Text style={styles.livePillText}>Demo listing · not available</Text>
          </View>
        )}
        {gallery.length > 1 ? (
          <View style={styles.galleryControls}>
            {gallery.map((_, index) => (
              <TouchableOpacity
                key={`${index}`}
                style={[styles.galleryDot, photoIndex === index && styles.galleryDotActive]}
                onPress={() => setPhotoIndex(index)}
                accessibilityRole="button"
                accessibilityLabel={`View property photo ${index + 1}`}
              />
            ))}
          </View>
        ) : null}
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
          <Text style={styles.price}>NPR {Number(listing.price || 0).toLocaleString()}</Text>
          <Text style={styles.priceUnit}>/ month</Text>
        </View>
        <View style={[styles.availability, available ? styles.available : styles.unavailable]}>
          <View style={[styles.availabilityDot, available ? styles.availableDot : styles.unavailableDot]} />
          <Text style={[styles.availabilityText, { color: available ? colors.success : colors.danger }]}>
          {available ? "Available to request" : bookedUntilLabel ? `Booked until ${bookedUntilLabel}` : "Currently unavailable"}
          </Text>
        </View>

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

        {amenities.filter(Boolean).length > 0 && (
          <View style={styles.featuresSection}>
            <Text style={styles.sectionLabel}>Amenities & facilities</Text>
            <View style={styles.tagRow}>
              {amenities
                .map((t) => String(t).trim())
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
            <Ionicons name="location-outline" size={16} color={colors.text} />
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
          style={[styles.bookNowBtn, (!canRequestBooking || listing.isSample) && styles.disabledAction]}
          disabled={!canRequestBooking || listing.isSample}
          onPress={() => navigation.navigate("Booking", { listing })}
        >
          <Text style={styles.bookNowText}>
            {listing.isSample
              ? "Demo only"
              : !canRequestBooking
                ? "Unavailable"
                : bookedUntilLabel
                  ? "Choose other dates"
                  : "Request to book"}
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
    backgroundColor: colors.background,
  },
  notFoundText: {
    fontSize: 14,
    color: colors.textSecondary,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  heroWrap: { position: "relative" },
  heroImage: { width: "100%", height: 288 },
  galleryControls: { position: "absolute", bottom: 14, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 7 },
  galleryDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.65)" },
  galleryDotActive: { width: 20, backgroundColor: "#fff" },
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
  demoPill: { backgroundColor: colors.warning },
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
    color: colors.text,
    letterSpacing: -0.5,
  },
  cityType: {
    fontSize: 14,
    color: colors.textSecondary,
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
    borderBottomColor: colors.border,
  },
  price: {
    fontSize: 30,
    fontWeight: "900",
    color: colors.text,
  },
  priceUnit: {
    fontSize: 14,
    color: colors.textSecondary,
    marginLeft: 4,
  },
  availability: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 7, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 7, marginTop: 10 },
  available: { backgroundColor: "rgba(25,122,86,0.1)" },
  unavailable: { backgroundColor: "rgba(185,56,56,0.1)" },
  availabilityDot: { width: 7, height: 7, borderRadius: 4 },
  availableDot: { backgroundColor: colors.success },
  unavailableDot: { backgroundColor: colors.danger },
  availabilityText: { fontWeight: "800", fontSize: 11 },
  statsRow: {
    flexDirection: "row",
    gap: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  statValue: {
    fontSize: 16,
    fontWeight: "bold",
    color: colors.text,
    marginTop: 4,
  },
  section: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sectionLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 2,
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: colors.textSecondary,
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
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  tagText: {
    fontSize: 12,
    fontWeight: "500",
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.text,
  },
  mapBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    marginBottom: 12,
  },
  mapBtnText: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.text,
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
  bookNowText: { color: colors.onPrimary, fontWeight: "800", fontSize: 15 },
  disabledAction: { opacity: 0.55 },
  contactBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: 14,
    alignItems: "center",
    marginTop: spacing.md,
  },
  contactBtnText: { color: colors.onPrimary, fontWeight: "800" },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: colors.overlay },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    paddingBottom: 36,
  },
  modalTitle: { fontSize: 20, fontWeight: "800", color: colors.text },
  modalHint: { color: colors.textSecondary, marginTop: 6, marginBottom: spacing.md },
  inquiryInput: {
    minHeight: 140,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    color: colors.text,
    backgroundColor: colors.surfaceElevated,
  },
  cancelInquiry: { alignItems: "center", padding: 14 },
  cancelInquiryText: { color: colors.textSecondary, fontWeight: "700" },
});
