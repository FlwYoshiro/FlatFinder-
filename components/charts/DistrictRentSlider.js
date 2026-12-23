import { useState, useMemo, useEffect } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
} from "react-native";
import { colors, radius, spacing } from "../../theme";
import { RentTypeBreakdown } from "./RentTypeBreakdown";

const BAR_MAX_HEIGHT = 120;
const CARD_WIDTH = 76;
const CARD_GAP = 10;
const SNAP_INTERVAL = CARD_WIDTH + CARD_GAP;

/**
 * Horizontal district bars — shows top N by default; slide works with fixed card width.
 */
export function DistrictRentSlider({
  data,
  onSelectDistrict,
  maxVisible = 12,
  showRentOnBars = true,
  selectedId: controlledId,
  showRentTypes = true,
  compact = false,
}) {
  const [internalId, setInternalId] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const selectedId = controlledId !== undefined ? controlledId : internalId;

  useEffect(() => {
    if (controlledId !== undefined) setInternalId(controlledId);
  }, [controlledId]);

  const sorted = useMemo(
    () => [...(data || [])].sort((a, b) => b.avgRent - a.avgRent),
    [data]
  );

  const visible = showAll ? sorted : sorted.slice(0, maxVisible);
  const maxRent = Math.max(...visible.map((d) => d.avgRent || 0), 1);

  if (!sorted.length) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No district data</Text>
      </View>
    );
  }

  const handlePress = (item) => {
    setInternalId(item.id);
    onSelectDistrict?.(item);
  };

  const selected = sorted.find((d) => d.id === selectedId);

  return (
    <View>
      <View style={styles.toolbar}>
        <Text style={styles.toolbarText}>
          Top {visible.length} of {sorted.length} destinations
        </Text>
        {sorted.length > maxVisible && (
          <TouchableOpacity onPress={() => setShowAll((v) => !v)}>
            <Text style={styles.showAll}>{showAll ? "Show less" : "Show all"}</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator
        decelerationRate="fast"
        snapToInterval={SNAP_INTERVAL}
        snapToAlignment="start"
        contentContainerStyle={styles.scrollContent}
      >
        {visible.map((item) => {
          const h = Math.max(10, ((item.avgRent || 0) / maxRent) * BAR_MAX_HEIGHT);
          const active = selectedId === item.id;
          const shortName = item.district.replace(/ \(.*\)/, "").split(" ")[0];
          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.card, active && styles.cardActive, { marginRight: CARD_GAP }]}
              onPress={() => handlePress(item)}
              activeOpacity={0.85}
            >
              {showRentOnBars && (
                <Text style={styles.rentTop}>
                  {item.avgRent != null ? `Rs.${(item.avgRent / 1000).toFixed(0)}k` : "—"}
                </Text>
              )}
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { height: h }]} />
              </View>
              <Text style={[styles.districtName, active && styles.districtNameActive]} numberOfLines={2}>
                {shortName}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {selected && !compact && (
        <View style={styles.detail}>
          <Text style={styles.detailTitle}>{selected.district}</Text>
          <Text style={styles.detailLine}>
            {selected.avgRent != null
              ? `Avg asking rent Rs.${selected.avgRent.toLocaleString()}/mo`
              : "No rent data"}
            {selected.hasListings ? " · active listings" : ""}
            {selected.listingCount > 0 ? ` · ${selected.listingCount} listed` : ""}
          </Text>
          {showRentTypes && selected.rentByType?.length > 0 && (
            <>
              <Text style={styles.rentTypeHeading}>Rent by property type</Text>
              <RentTypeBreakdown rentByType={selected.rentByType} />
            </>
          )}
        </View>
      )}

      {!compact && (
        <Text style={styles.hint}>Slide horizontally · tap a bar to select district</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    marginBottom: 6,
  },
  toolbarText: { fontSize: 12, color: colors.textSecondary, fontWeight: "600" },
  showAll: { fontSize: 12, color: colors.primary, fontWeight: "800" },
  scrollContent: {
    paddingLeft: spacing.lg,
    paddingRight: spacing.lg,
    paddingVertical: 8,
    alignItems: "flex-end",
  },
  card: {
    width: CARD_WIDTH,
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryMuted,
    borderWidth: 2,
  },
  rentTop: { fontSize: 10, fontWeight: "800", color: colors.primary, marginBottom: 4 },
  barTrack: {
    height: BAR_MAX_HEIGHT,
    width: 32,
    justifyContent: "flex-end",
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    overflow: "hidden",
  },
  barFill: {
    width: "100%",
    backgroundColor: colors.primary,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  districtName: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 6,
    minHeight: 26,
  },
  districtNameActive: { color: colors.text, fontWeight: "800" },
  hint: {
    textAlign: "center",
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 8,
    paddingHorizontal: spacing.lg,
  },
  detail: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  detailTitle: { fontSize: 15, fontWeight: "800", color: colors.text },
  detailLine: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
  rentTypeHeading: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textMuted,
    marginTop: 10,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  empty: { height: 80, alignItems: "center", justifyContent: "center" },
  emptyText: { color: colors.textMuted },
});
