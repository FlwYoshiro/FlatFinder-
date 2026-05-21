import { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FavouriteButton } from "./SaveButton";
import { ListingImage } from "./ListingImage";
import { showAlert } from "../helpers/showAlert";
import { colors, radius, shadows } from "../theme";
import { normalizeListingType } from "../config/propertyTypes";

export function ListingCard({ item, isSaved, onSaveToggle, onPress, dealBadge, distanceLabel }) {
  const [savePending, setSavePending] = useState(false);
  const typeLabel = normalizeListingType(item.type);
  const rating = item.rating ?? 4.2;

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
    <TouchableOpacity onPress={onPress} activeOpacity={0.9} style={[styles.card, shadows.card]}>
      <View style={styles.imageWrap}>
        <ListingImage listing={item} style={styles.cardImage} />
        {item.isLive && (
          <View style={styles.liveBadge}>
            <Text style={styles.liveBadgeText}>LIVE</Text>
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

      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
        <Text style={styles.cardMeta} numberOfLines={1}>
          {item.district || item.address || item.suburb}, {item.city || "Nepal"}
        </Text>
        <View style={styles.metaRow}>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={14} color={colors.star} />
            <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
          </View>
          <Text style={styles.typePill}>{typeLabel}</Text>
          {distanceLabel && <Text style={styles.dist}>{distanceLabel}</Text>}
          {item.area_sqft || item.areaSqft ? (
            <Text style={styles.sqft}>{item.area_sqft || item.areaSqft} sqft</Text>
          ) : (
            <Text style={styles.sqft}>{item.rooms} rooms</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
    flexDirection: "row",
    padding: 10,
    gap: 12,
  },
  imageWrap: { width: 120, height: 120, borderRadius: radius.md, overflow: "hidden" },
  cardImage: { width: "100%", height: "100%" },
  liveBadge: {
    position: "absolute",
    top: 28,
    left: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 3,
  },
  liveBadgeText: { fontSize: 7, fontWeight: "800", color: "#fff" },
  priceTag: {
    position: "absolute",
    bottom: 8,
    left: 8,
    backgroundColor: colors.priceTag,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
    flexDirection: "row",
    alignItems: "baseline",
  },
  priceTagText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  priceTagUnit: { color: "rgba(255,255,255,0.9)", fontSize: 9, marginLeft: 2 },
  heartWrap: { position: "absolute", top: 6, right: 6 },
  dealBadge: {
    position: "absolute",
    top: 6,
    left: 6,
    backgroundColor: colors.accent,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  dealBadgeText: { fontSize: 9, fontWeight: "700", color: "#fff" },
  cardBody: { flex: 1, justifyContent: "center" },
  cardTitle: { fontSize: 16, fontWeight: "800", color: colors.text },
  cardMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 8 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  ratingText: { fontSize: 12, fontWeight: "700", color: colors.text },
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
});
