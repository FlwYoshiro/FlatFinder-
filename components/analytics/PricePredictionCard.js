import { useState, useEffect, useMemo } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { DistrictPicker } from "../ui/DistrictPicker";
import { ChipRow } from "../ui/ChipRow";
import { LISTING_TYPES } from "../../config/propertyTypes";
import { computeMonthlyRent } from "../../config/rentPricing";
import { predictListingPrice } from "../../services/listingPriceService";
import { getNepalDatasetSummary } from "../../services/datasetAnalyticsService";
import { DATASET_LABEL, DATASET_START_YEAR, DATASET_END_YEAR } from "../../config/mlDataset";
import { colors, radius, spacing, typography, shadows } from "../../theme";

const DEFAULT_DISTRICT = { name: "Kathmandu", lat: 27.7172, lng: 85.324, popularity: 1.0 };

/**
 * Interactive ML / parametric rent estimate for analytics dashboard.
 */
export function PricePredictionCard({ appAvgRent, datasetAvgRent }) {
  const ds = getNepalDatasetSummary();
  const marketAvgRent = appAvgRent;
  const datasetAvg = datasetAvgRent ?? ds.avg_rent_2026_npr;
  const [district, setDistrict] = useState(DEFAULT_DISTRICT);
  const [type, setType] = useState("Flat");
  const [predicted, setPredicted] = useState(null);
  const [loading, setLoading] = useState(false);

  const parametric = useMemo(() => {
    if (!district?.name) return null;
    return computeMonthlyRent({
      district: district.name,
      type,
      rooms: type === "Villa" ? 4 : type === "House" ? 3 : 2,
      areaSqft: type === "Villa" ? 2200 : type === "House" ? 1200 : 850,
      furnishing: "Semi-Furnished",
      condition: "Good",
      popularity: district.popularity ?? 0.7,
    });
  }, [district, type]);

  useEffect(() => {
    if (!district?.name) return;
    let cancelled = false;
    setLoading(true);
    predictListingPrice({
      type,
      district: district.name,
      areaSqft: type === "Villa" ? 2200 : 850,
      rooms: type === "Villa" ? 4 : 2,
      furnishing: "Semi-Furnished",
      condition: "Good",
      latitude: district.lat,
      longitude: district.lng,
    })
      .then((r) => {
        if (!cancelled) setPredicted(r);
      })
      .catch(() => {
        if (!cancelled) setPredicted({ priceNpr: parametric, source: "formula" });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [district, type, parametric]);

  const finalPrice = predicted?.priceNpr ?? parametric ?? 0;
  const vsMarket = marketAvgRent > 0 ? Math.round(((finalPrice - marketAvgRent) / marketAvgRent) * 100) : null;

  return (
    <View style={[styles.card, shadows.card]}>
      <Text style={styles.title}>FlatFinder AI rent prediction</Text>
      <Text style={styles.sub}>
        {DATASET_LABEL} ({DATASET_START_YEAR}–{DATASET_END_YEAR}) · {ds.total_listings} training records
      </Text>

      <Text style={styles.fieldLabel}>District</Text>
      <DistrictPicker value={district?.name} onChange={setDistrict} />

      <Text style={styles.fieldLabel}>Property type</Text>
      <ChipRow options={LISTING_TYPES} selected={type} onSelect={setType} />

      <View style={styles.resultBox}>
        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <>
            <Text style={styles.resultLabel}>Predicted monthly rent</Text>
            <Text style={styles.resultPrice}>Rs. {finalPrice?.toLocaleString()}</Text>
            <Text style={styles.resultMeta}>
              {predicted?.source === "hybrid" || predicted?.source === "ml"
                ? "ML + formula blend"
                : predicted?.source === "formula"
                  ? "Parametric formula"
                  : "Live estimate"}
              {predicted?.mlNpr != null && predicted?.parametricNpr != null
                ? ` · ML Rs.${predicted.mlNpr.toLocaleString()} · base Rs.${predicted.parametricNpr.toLocaleString()}`
                : ""}
            </Text>
            {vsMarket != null && (
              <Text style={[styles.vsMarket, vsMarket > 0 ? styles.vsUp : styles.vsDown]}>
                {vsMarket > 0 ? "+" : ""}{vsMarket}% vs your listed avg (Rs.{marketAvgRent?.toLocaleString()})
              </Text>
            )}
          </>
        )}
      </View>

      <View style={styles.compareRow}>
        <ComparePill label="Dataset 2026 avg" value={datasetAvg} />
        <ComparePill label="App listings avg" value={marketAvgRent} />
        <ComparePill label="This prediction" value={finalPrice} highlight />
      </View>
    </View>
  );
}

function ComparePill({ label, value, highlight }) {
  return (
    <View style={[styles.pill, highlight && styles.pillHighlight]}>
      <Text style={[styles.pillLabel, highlight && styles.pillLabelHighlight]}>{label}</Text>
      <Text style={[styles.pillValue, highlight && styles.pillValueHighlight]}>
        {value ? `Rs.${Number(value).toLocaleString()}` : "—"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  title: { ...typography.h2, color: colors.text },
  sub: { fontSize: 12, color: colors.textSecondary, marginTop: 4, marginBottom: spacing.md },
  fieldLabel: { ...typography.label, color: colors.textMuted, marginTop: 8, marginBottom: 6 },
  resultBox: {
    marginTop: spacing.md,
    padding: spacing.lg,
    backgroundColor: "#ECFDF5",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    alignItems: "center",
    minHeight: 100,
    justifyContent: "center",
  },
  resultLabel: { fontSize: 12, fontWeight: "700", color: colors.primaryDark },
  resultPrice: { fontSize: 32, fontWeight: "900", color: colors.primary, marginTop: 4 },
  resultMeta: { fontSize: 11, color: colors.textSecondary, marginTop: 6, textAlign: "center" },
  vsMarket: { fontSize: 12, fontWeight: "700", marginTop: 8 },
  vsUp: { color: colors.accent },
  vsDown: { color: colors.primaryDark },
  compareRow: { flexDirection: "row", gap: 8, marginTop: spacing.md },
  pill: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    padding: 10,
    alignItems: "center",
  },
  pillHighlight: { backgroundColor: colors.primary },
  pillLabel: { fontSize: 9, fontWeight: "700", color: colors.textMuted, textAlign: "center" },
  pillLabelHighlight: { color: "rgba(255,255,255,0.85)" },
  pillValue: { fontSize: 11, fontWeight: "800", color: colors.text, marginTop: 4, textAlign: "center" },
  pillValueHighlight: { color: "#fff" },
});
