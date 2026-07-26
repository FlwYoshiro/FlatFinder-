import { useMemo } from "react";
import { ScrollView, TouchableOpacity, Text, StyleSheet, View } from "react-native";
import { LISTING_TYPES, normalizeListingType } from "../../config/propertyTypes";
import { colors, radius, spacing } from "../../theme";

const TYPE_ICONS = {
  Flat: "layers",
  Apartment: "business",
  House: "home",
  Villa: "star",
};

const TYPE_COLORS = {
  Flat: colors.primary,
  Apartment: "#3B82F6",
  House: "#8B5CF6",
  Villa: colors.accent,
};

const CARD_W = 100;

/**
 * Property types in selected district — Apartment, Villa, Flat, House with rent.
 */
export function MapPropertyTypeSlider({
  rentByType,
  listingsInDistrict = [],
  selectedType,
  onSelect,
}) {
  const rows = useMemo(() => {
    const byType = {};
    (rentByType || []).forEach((r) => {
      byType[r.type] = r;
    });
    return LISTING_TYPES.map((type) => {
      const row = byType[type] || {};
      const liveCount = listingsInDistrict.filter(
        (l) => normalizeListingType(l.type) === type
      ).length;
      return {
        type,
        avgRent: row.avgRent || 0,
        listingCount: liveCount || row.listingCount || 0,
        hasListings: liveCount > 0 || row.hasListings,
        source: liveCount > 0 ? "live" : row.hasListings ? "market" : "ai",
      };
    });
  }, [rentByType, listingsInDistrict]);

  return (
    <View>
      <Text style={styles.label}>Property type</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={CARD_W + 8}
        contentContainerStyle={styles.scroll}
      >
        {rows.map((row) => {
          const active = selectedType === row.type;
          return (
            <TouchableOpacity
              key={row.type}
              style={[
                styles.card,
                active && styles.cardActive,
                { borderLeftColor: TYPE_COLORS[row.type] },
              ]}
              onPress={() => onSelect?.(active ? null : row.type)}
              activeOpacity={0.85}
            >
              <Text style={[styles.typeName, active && styles.typeNameActive]}>{row.type}</Text>
              <Text style={[styles.rent, active && styles.rentActive]}>
                Rs.{row.avgRent?.toLocaleString()}
              </Text>
              <Text style={styles.meta}>
                /mo · {row.listingCount > 0 ? `${row.listingCount} listed` : "AI estimate"}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    paddingHorizontal: spacing.md,
    marginTop: 10,
    marginBottom: 6,
  },
  scroll: { paddingHorizontal: spacing.md, paddingBottom: 4 },
  card: {
    width: CARD_W,
    marginRight: 8,
    padding: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
  },
  cardActive: {
    backgroundColor: "#ECFDF5",
    borderColor: colors.primary,
  },
  typeName: { fontSize: 13, fontWeight: "800", color: colors.text },
  typeNameActive: { color: colors.primaryDark },
  rent: { fontSize: 14, fontWeight: "800", color: colors.primary, marginTop: 4 },
  rentActive: { color: colors.primaryDark },
  meta: { fontSize: 9, color: colors.textMuted, marginTop: 2 },
});
