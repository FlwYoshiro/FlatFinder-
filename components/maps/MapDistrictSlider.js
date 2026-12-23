import { ScrollView, TouchableOpacity, Text, StyleSheet, View } from "react-native";
import { colors, radius, spacing } from "../../theme";

const CHIP_MIN = 88;

/**
 * Simple horizontal district picker — Kathmandu, Pokhara, etc.
 */
export function MapDistrictSlider({ districts, selectedId, onSelect }) {
  const sorted = [...(districts || [])].sort(
    (a, b) => (b.popularity || 0) - (a.popularity || 0) || (b.avgRent || 0) - (a.avgRent || 0)
  );

  if (!sorted.length) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>Loading districts…</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.label}>District</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={CHIP_MIN + 8}
        contentContainerStyle={styles.scroll}
      >
        {sorted.map((d) => {
          const active = selectedId === d.id;
          const short = d.district.replace(/ \(.*\)/, "");
          return (
            <TouchableOpacity
              key={d.id}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => onSelect?.(active ? null : d)}
              activeOpacity={0.85}
            >
              <Text style={[styles.chipName, active && styles.chipNameActive]} numberOfLines={1}>
                {short}
              </Text>
              <Text style={[styles.chipRent, active && styles.chipRentActive]}>
                Rs.{Math.round((d.avgRent || 0) / 1000)}k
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
    marginBottom: 6,
  },
  scroll: { paddingHorizontal: spacing.md, paddingBottom: 4 },
  chip: {
    minWidth: CHIP_MIN,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginRight: 8,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark,
  },
  chipName: { fontSize: 13, fontWeight: "800", color: colors.text },
  chipNameActive: { color: colors.onPrimary },
  chipRent: { fontSize: 10, fontWeight: "600", color: colors.primary, marginTop: 2 },
  chipRentActive: { color: colors.onPrimary },
  empty: { padding: spacing.md },
  emptyText: { fontSize: 12, color: colors.textMuted },
});
