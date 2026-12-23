import { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, useColorScheme } from "react-native";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import { FavouriteButton } from "./SaveButton";
import { ListingImage } from "./ListingImage";
import { showAlert } from "../helpers/showAlert";
import { colors, radius, shadows } from "../theme";
import { normalizeListingType } from "../config/propertyTypes";

export function ListingCard({ item, isSaved, onSaveToggle, onPress, dealBadge, distanceLabel }) {
  const [savePending, setSavePending] = useState(false);
  const dark = useColorScheme() === "dark";
  const typeLabel = normalizeListingType(item.type);

  const handleSave = async () => {
    if (savePending) return;
    setSavePending(true);
    try {
      await onSaveToggle(item.id, isSaved);
    } catch {
      showAlert("Offline", "Changes will sync when reconnected.");
    } finally {
      setSavePending(false);
    }
  };

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.94} style={[styles.card, shadows.card]}>
      <View style={styles.imageWrap}>
        <ListingImage listing={item} style={styles.cardImage} />
        {item.isLive && (
          <View style={styles.liveBadge}>
            <Text style={styles.liveBadgeText}>AVAILABLE</Text>
          </View>
        )}
        {item.isSample && (
          <View style={styles.demoBadge}>
            <Text style={styles.liveBadgeText}>DEMO</Text>
          </View>
        )}
        <View style={styles.priceTag}>
          <Text style={styles.priceTagText}>Rs.{Number(item.price).toLocaleString()}</Text>
          <Text style={styles.priceTagUnit}>/mo</Text>
        </View>
        <View style={styles.heartWrap}>
          <FavouriteButton isSaved={isSaved} onPress={handleSave} />
        </View>
        {dealBadge && (
          <View style={styles.dealBadge}>
            <Text style={styles.dealBadgeText}>{dealBadge}</Text>
          </View>
        )}
      </View>

      <BlurView intensity={24} tint={dark ? "dark" : "light"} style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={13} color={colors.textMuted} />
          <Text style={styles.cardMeta} numberOfLines={1}>
            {item.district || item.address || item.suburb}, {item.city || "Nepal"}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="bed-outline" size={14} color={colors.primary} />
            <Text style={styles.sqft}>{item.rooms ? `${item.rooms} bed` : typeLabel}</Text>
          </View>
          {item.bathrooms != null ? (
            <View style={styles.metaItem}>
              <Ionicons name="water-outline" size={13} color={colors.primary} />
              <Text style={styles.sqft}>{item.bathrooms} bath</Text>
            </View>
          ) : null}
          {item.area_sqft || item.areaSqft ? (
            <Text style={styles.sqft}>{item.area_sqft || item.areaSqft} sqft</Text>
          ) : null}
          {distanceLabel ? <Text style={styles.dist}>{distanceLabel}</Text> : null}
          {Number.isFinite(Number(item.rating || item.averageRating)) && Number(item.rating || item.averageRating) > 0 ? (
            <View style={styles.rating}>
              <Ionicons name="star" size={12} color={colors.star} />
              <Text style={styles.ratingText}>{Number(item.rating || item.averageRating).toFixed(1)}</Text>
            </View>
          ) : null}
        </View>
      </BlurView>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 14,
    borderRadius: radius.md,
    overflow: "hidden",
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  imageWrap: { width: "100%", aspectRatio: 1.28, borderRadius: radius.md, overflow: "hidden" },
  cardImage: { width: "100%", height: "100%" },
  liveBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: "rgba(25,122,86,0.94)",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  liveBadgeText: { fontSize: 9, fontWeight: "800", color: "#fff" },
  demoBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: colors.warning,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 3,
  },
  priceTag: {
    position: "absolute",
    bottom: 10,
    left: 10,
    backgroundColor: "rgba(15,30,44,0.88)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.sm,
    flexDirection: "row",
    alignItems: "baseline",
  },
  priceTagText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  priceTagUnit: { color: "rgba(255,255,255,0.9)", fontSize: 9, marginLeft: 2 },
  heartWrap: { position: "absolute", top: 8, right: 8 },
  dealBadge: {
    position: "absolute",
    top: 6,
    left: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  dealBadgeText: { fontSize: 9, fontWeight: "700", color: colors.onPrimary },
  cardBody: { paddingHorizontal: 12, paddingVertical: 11 },
  cardTitle: { fontSize: 15, fontWeight: "800", color: colors.text },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 4 },
  cardMeta: { flex: 1, fontSize: 11, color: colors.textSecondary },
  metaRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 9 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 3 },
  typePill: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.text,
    backgroundColor: colors.background,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  dist: { fontSize: 11, color: colors.primary, fontWeight: "600" },
  sqft: { fontSize: 11, color: colors.textMuted },
  rating: { flexDirection: "row", alignItems: "center", gap: 3, marginLeft: "auto" },
  ratingText: { color: colors.text, fontSize: 11, fontWeight: "800" },
});
