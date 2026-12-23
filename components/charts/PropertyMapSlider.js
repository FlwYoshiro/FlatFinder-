import { useRef } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../../theme";
import { normalizeListingType } from "../../config/propertyTypes";

const CARD_WIDTH = 168;
const CARD_GAP = 10;
const SNAP = CARD_WIDTH + CARD_GAP;

/**
 * Horizontal property cards for map — book or view details.
 */
export function PropertyMapSlider({
  listings,
  selectedId,
  onSelect,
  onView,
  onBook,
  districtLabel,
}) {
  const scrollRef = useRef(null);

  if (!listings?.length) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>
          {districtLabel
            ? `No properties with map pins in ${districtLabel}`
            : "Select a district to browse properties"}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title}>
          Properties in {districtLabel || "area"} ({listings.length})
        </Text>
        <Text style={styles.hint}>Slide · tap to focus · book instantly</Text>
      </View>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={SNAP}
        snapToAlignment="start"
        contentContainerStyle={styles.scroll}
      >
        {listings.map((item) => {
          const active = selectedId === item.id;
          const type = normalizeListingType(item.type);
          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.card, active && styles.cardActive]}
              onPress={() => onSelect?.(item)}
              activeOpacity={0.9}
            >
              {item.isLive && (
                <View style={styles.liveBadge}>
                  <Text style={styles.liveText}>LIVE</Text>
                </View>
              )}
              <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={styles.cardMeta} numberOfLines={1}>
                {type} · {item.rooms ?? "—"} bed
              </Text>
              <Text style={styles.price}>
                Rs.{Number(item.price || 0).toLocaleString()}
                <Text style={styles.priceUnit}>/mo</Text>
              </Text>
              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.viewBtn}
                  onPress={() => onView?.(item)}
                >
                  <Ionicons name="eye-outline" size={14} color={colors.text} />
                  <Text style={styles.viewBtnText}>View</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.bookBtn}
                  onPress={() => onBook?.(item)}
                >
                  <Ionicons name="calendar" size={14} color="#fff" />
                  <Text style={styles.bookBtnText}>Book</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 4 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    paddingHorizontal: spacing.md,
    marginBottom: 8,
  },
  title: { fontSize: 12, fontWeight: "800", color: colors.text },
  hint: { fontSize: 10, color: colors.textMuted },
  scroll: { paddingHorizontal: spacing.md, paddingBottom: 4 },
  card: {
    width: CARD_WIDTH,
    marginRight: CARD_GAP,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardActive: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: colors.primaryMuted,
  },
  liveBadge: {
    alignSelf: "flex-start",
    backgroundColor: colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 6,
  },
  liveText: { fontSize: 9, fontWeight: "800", color: colors.onPrimary },
  cardTitle: { fontSize: 13, fontWeight: "800", color: colors.text, minHeight: 34 },
  cardMeta: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  price: { fontSize: 15, fontWeight: "800", color: colors.primary, marginTop: 6 },
  priceUnit: { fontSize: 11, fontWeight: "600", color: colors.textSecondary },
  actions: { flexDirection: "row", gap: 6, marginTop: 10 },
  viewBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  viewBtnText: { fontSize: 11, fontWeight: "700", color: colors.text },
  bookBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
  },
  bookBtnText: { fontSize: 11, fontWeight: "800", color: colors.onPrimary },
  empty: { padding: spacing.md, alignItems: "center" },
  emptyText: { fontSize: 12, color: colors.textMuted, textAlign: "center" },
});
