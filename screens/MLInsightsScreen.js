import { useEffect, useState, useCallback } from "react";
import {
  View, Text, ScrollView, StyleSheet, ActivityIndicator, TextInput,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { GradientHeader } from "../components/ui/GradientHeader";
import { DistrictPicker } from "../components/ui/DistrictPicker";
import { ChipRow } from "../components/ui/ChipRow";
import { MetricsComparisonChart } from "../components/charts/SimpleCharts";
import { Button } from "../components/Button";
import { predictListingPrice } from "../services/listingPriceService";
import { getModelMetrics } from "../services/mlApiService";
import { getDistrictByName } from "../config/nepalLocations";
import {
  LISTING_TYPES,
  FURNISHING_OPTIONS,
  CONDITION_OPTIONS,
  TYPE_BASE_SQFT,
} from "../config/propertyTypes";
import { colors, spacing, radius, typography } from "../theme";

const DEFAULT_DISTRICT = getDistrictByName("Kathmandu");

export default function MLInsightsScreen() {
  const navigation = useNavigation();
  const [metrics, setMetrics] = useState([]);
  const [district, setDistrict] = useState(DEFAULT_DISTRICT);
  const [type, setType] = useState("Flat");
  const [rooms, setRooms] = useState("2");
  const [areaSqft, setAreaSqft] = useState(String(TYPE_BASE_SQFT.Flat));
  const [furnishing, setFurnishing] = useState("Semi-Furnished");
  const [condition, setCondition] = useState("Good");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [predicting, setPredicting] = useState(false);

  useEffect(() => {
    getModelMetrics().then((m) => setMetrics(m?.models || m || []));
  }, []);

  useEffect(() => {
    setAreaSqft(String(TYPE_BASE_SQFT[type] ?? 800));
  }, [type]);

  const runPrediction = useCallback(async () => {
    if (!district?.name) return;
    setPredicting(true);
    try {
      const res = await predictListingPrice({
        type,
        district: district.name,
        areaSqft,
        rooms,
        furnishing,
        condition,
        amenities: "wifi,parking,water,security",
        latitude: district.lat,
        longitude: district.lng,
      });
      setResult(res);
    } catch {
      setResult(null);
    } finally {
      setPredicting(false);
    }
  }, [district, type, areaSqft, rooms, furnishing, condition]);

  useEffect(() => {
    const t = setTimeout(runPrediction, 300);
    return () => clearTimeout(t);
  }, [runPrediction]);

  const handlePredict = async () => {
    setLoading(true);
    await runPrediction();
    setLoading(false);
  };

  const b = result?.breakdown;

  return (
    <View style={styles.screen}>
      <GradientHeader
        title="Rent estimator"
        subtitle="Indicative monthly rent estimate"
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.sectionTitle}>Model performance</Text>
        {metrics.length ? (
          <MetricsComparisonChart metrics={metrics} />
        ) : (
          <Text style={styles.hint}>
            No verified market model is available. The included 850-record dataset is synthetic demo data and is not used for predictions.
          </Text>
        )}

        <Text style={[styles.sectionTitle, { marginTop: spacing.lg }]}>Predict rent</Text>
        <Text style={styles.hint}>
          Estimate monthly rent from property details. Until verified rental data is connected, this uses a formula instead of the bundled synthetic model data.
        </Text>

        <DistrictPicker label="District / destination" value={district?.name} onChange={setDistrict} />

        <Text style={styles.fieldLabel}>Property type</Text>
        <ChipRow options={LISTING_TYPES} selected={type} onSelect={setType} />

        <Text style={styles.fieldLabel}>Furnishing</Text>
        <ChipRow options={FURNISHING_OPTIONS} selected={furnishing} onSelect={setFurnishing} />

        <Text style={styles.fieldLabel}>Condition</Text>
        <ChipRow options={CONDITION_OPTIONS} selected={condition} onSelect={setCondition} />

        <View style={styles.rowInputs}>
          <View style={styles.half}>
            <Text style={styles.fieldLabel}>Bedrooms</Text>
            <TextInput style={styles.input} value={rooms} onChangeText={setRooms} keyboardType="number-pad" />
          </View>
          <View style={styles.half}>
            <Text style={styles.fieldLabel}>Area (sqft)</Text>
            <TextInput style={styles.input} value={areaSqft} onChangeText={setAreaSqft} keyboardType="number-pad" />
          </View>
        </View>

        <Button
          title={predicting || loading ? "Estimating rent…" : "Estimate monthly rent"}
          onPress={handlePredict}
          loading={predicting || loading}
        />

        {(predicting || loading) && !result && (
          <ActivityIndicator style={{ marginTop: 16 }} color={colors.primary} />
        )}

        {result?.priceNpr ? (
          <View style={styles.resultBox}>
            <Text style={styles.predicted}>Rs. {result.priceNpr?.toLocaleString()}/month</Text>
            <Text style={styles.source}>
              {result.marketVerified ? "Verified model estimate" : "Indicative formula estimate"} · {type} · {result.district}
            </Text>
            {!result.marketVerified ? (
              <Text style={styles.hint}>
                This is a rough rent estimate, not a verified market price or property sale valuation.
              </Text>
            ) : null}
            {b && (
              <View style={styles.breakdown}>
                <BreakdownRow label={result.marketVerified ? "Base (parametric)" : "Formula estimate"} value={`Rs.${b.parametricNpr?.toLocaleString()}`} />
                {result.marketVerified ? <BreakdownRow label="ML blend" value={`Rs.${b.mlNpr?.toLocaleString()}`} /> : null}
                <BreakdownRow label="Rooms" value={String(b.rooms)} />
                <BreakdownRow label="Area" value={`${b.areaSqft} sqft`} />
                {b.mlCityBucket ? <BreakdownRow label="Region bucket" value={b.mlCityBucket} /> : null}
                {Number.isFinite(b.distanceKm) ? <BreakdownRow label="Distance" value={`${b.distanceKm} km`} /> : null}
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function BreakdownRow({ label, value }) {
  return (
    <View style={styles.breakRow}>
      <Text style={styles.breakLabel}>{label}</Text>
      <Text style={styles.breakValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 48, gap: 12 },
  sectionTitle: { ...typography.h2, color: colors.text },
  hint: { fontSize: 13, color: colors.textSecondary, lineHeight: 18, marginBottom: 4 },
  fieldLabel: {
    fontSize: 11, fontWeight: "700", color: colors.textMuted, marginTop: 8, letterSpacing: 0.5,
  },
  rowInputs: { flexDirection: "row", gap: 12 },
  half: { flex: 1 },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    padding: 12, fontSize: 16, fontWeight: "600", color: colors.text,
    backgroundColor: colors.surface, marginTop: 4,
  },
  resultBox: {
    marginTop: 8, padding: 16, backgroundColor: colors.primaryMuted,
    borderRadius: radius.lg, borderLeftWidth: 4, borderLeftColor: colors.primary,
  },
  predicted: { fontSize: 28, fontWeight: "800", color: colors.primary },
  source: { color: colors.textSecondary, marginTop: 4, fontWeight: "600" },
  breakdown: { marginTop: 12, gap: 6 },
  breakRow: { flexDirection: "row", justifyContent: "space-between" },
  breakLabel: { fontSize: 12, color: colors.textMuted },
  breakValue: { fontSize: 12, fontWeight: "700", color: colors.text },
});
