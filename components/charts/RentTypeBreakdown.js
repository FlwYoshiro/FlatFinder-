import { View, Text, StyleSheet } from "react-native";
import { colors, radius, spacing } from "../../theme";

const TYPE_COLORS = {
  Flat: colors.primary,
  Apartment: "#3B82F6",
  House: "#8B5CF6",
  Villa: colors.accent,
};

function formatRent(n) {
  if (!n) return "—";
  if (n >= 1000) return `Rs.${Math.round(n / 1000)}k`;
  return `Rs.${n}`;
}

/**
 * Compact row showing avg rent per property type in a district.
 */
export function RentTypeBreakdown({ rentByType, compact = false }) {
  if (!rentByType?.length) return null;

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      {rentByType.map((row) => (
        <View key={row.type} style={[styles.chip, compact && styles.chipCompact]}>
          <View style={[styles.dot, { backgroundColor: TYPE_COLORS[row.type] || colors.primary }]} />
          <Text style={styles.typeLabel}>{row.type}</Text>
          <Text style={[styles.rent, row.hasListings && styles.rentLive]}>
            {formatRent(row.avgRent)}
          </Text>
          {!compact && (
            <Text style={styles.source}>
              {row.hasListings ? `${row.listingCount} listed` : "AI"}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: spacing.sm,
  },
  wrapCompact: { marginTop: 6, gap: 6 },
  chip: {
    minWidth: 72,
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipCompact: { minWidth: 64, paddingVertical: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, marginBottom: 4 },
  typeLabel: { fontSize: 9, fontWeight: "700", color: colors.textMuted, textTransform: "uppercase" },
  rent: { fontSize: 12, fontWeight: "800", color: colors.textSecondary },
  rentLive: { color: colors.primary },
  source: { fontSize: 9, color: colors.textMuted, marginTop: 2 },
});
