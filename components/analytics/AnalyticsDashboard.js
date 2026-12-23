import { useMemo } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PricePredictionCard } from "./PricePredictionCard";
import { ChartCard } from "./ChartCard";
import { RentTypeBreakdown } from "../charts/RentTypeBreakdown";
import {
  RentTrendLineChart,
  RentByTypeChart,
  CityRentBarChart,
  TypeRentBarChart,
  TypePieChart,
  MetricsComparisonChart,
  RevenueLineChart,
  DemandHeatmap,
} from "../charts/SimpleCharts";
import { MapDistrictSlider } from "../maps/MapDistrictSlider";
import { APP_NAME, DATASET_BADGE } from "../../config/branding";
import { colors, spacing, radius, typography, shadows } from "../../theme";

export function AnalyticsDashboard({
  data,
  navigation,
  trendMode,
  onTrendModeChange,
  selectedDistrict,
  onSelectDistrict,
  refreshControl,
}) {
  if (!data?.marketDataVerified) {
    const listings = data?.listings || [];
    return (
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        <View style={[styles.hero, shadows.card]}>
          <Text style={styles.heroBrand}>{APP_NAME} · VERIFIED PLATFORM ACTIVITY</Text>
          <Text style={styles.heroTitle}>Your rental marketplace</Text>
          <Text style={styles.heroSub}>
            Statistics below use live Firestore listings only. The bundled 850-row training set is synthetic demo data and is excluded from market estimates.
          </Text>
          <View style={styles.kpiGrid}>
            <KpiTile icon="home" label="Live listings" value={String(listings.length)} />
            <KpiTile
              icon="cash"
              label="Average asking rent"
              value={data?.appAvgRentNpr ? `Rs.${data.appAvgRentNpr.toLocaleString()}` : "—"}
            />
          </View>
        </View>

        <ChartCard title="Verified rent estimates" subtitle="Unavailable until verified rental records are connected" badge="Not trained">
          <Text style={styles.mlHint}>
            Existing model artifacts were trained on generated data. Search and recommendations remain available, but no market-price prediction is shown.
          </Text>
        </ChartCard>

        <ChartCard title="Live listing mix" subtitle={`${listings.length} actual platform records`}>
          {data?.appTypeChart?.length ? (
            <TypePieChart data={data.appTypeChart} />
          ) : (
            <Text style={styles.mlHint}>No live property records yet.</Text>
          )}
        </ChartCard>

        <ChartCard title="District listings" subtitle="Asking rent from real platform records only">
          {(data?.districtChart || []).filter((d) => d.listingCount > 0).map((district) => (
            <View key={district.id} style={styles.metricRow}>
              <Text style={styles.metricName}>{district.district}</Text>
              <Text style={styles.metricVals}>
                {district.listingCount} listing{district.listingCount === 1 ? "" : "s"} ·{" "}
                {district.avgRent ? `Rs.${district.avgRent.toLocaleString()} avg` : "no price data"}
              </Text>
            </View>
          ))}
          {!data?.districtChart?.some((d) => d.listingCount > 0) ? (
            <Text style={styles.mlHint}>No live property records yet.</Text>
          ) : null}
        </ChartCard>
      </ScrollView>
    );
  }

  const ds = data?.datasetSummary;
  const overview = data?.datasetOverview;
  const trendData = trendMode === "2026" ? data?.rentTrend2026 : data?.rentTrendNominal;
  const metrics = Array.isArray(data?.modelMetrics) ? data.modelMetrics : [];

  const selected = useMemo(
    () => (data?.districtChart || []).find((d) => d.id === selectedDistrict?.id) ?? selectedDistrict,
    [data?.districtChart, selectedDistrict]
  );

  const datasetRentByType = useMemo(
    () =>
      (data?.rentByTypeChart || []).map((t) => ({
        type: t.type,
        avgRent: t.avgRent,
        listingCount: t.count,
        hasListings: true,
      })),
    [data?.rentByTypeChart]
  );

  const cityHeatmap = useMemo(
    () =>
      (data?.rentByCityChart || []).map((c) => ({
        city: c.city,
        avgRent: c.avgRent,
        count: c.count,
      })),
    [data?.rentByCityChart]
  );

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
    >
      {/* Market overview */}
      <View style={[styles.hero, shadows.card]}>
        <View style={styles.heroTop}>
          <View>
            <Text style={styles.heroBrand}>{APP_NAME} Analytics</Text>
            <Text style={styles.heroTitle}>Nepal rental market</Text>
          </View>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>{DATASET_BADGE}</Text>
          </View>
        </View>
        <Text style={styles.heroSub}>
          {ds?.total_listings ?? 850} training records · {overview?.cityCount ?? 7} cities · inflation{" "}
          {((overview?.inflationRate ?? 0.065) * 100).toFixed(1)}%/yr
        </Text>
        <View style={styles.kpiGrid}>
          <KpiTile icon="trending-up" label="2026 avg rent" value={`Rs.${(overview?.avgRent2026Npr || 0).toLocaleString()}`} />
          <KpiTile icon="stats-chart" label="Median 2026" value={`Rs.${(overview?.medianRent2026Npr || 0).toLocaleString()}`} />
          <KpiTile icon="time" label="Historical avg" value={`Rs.${(overview?.avgRentNpr || 0).toLocaleString()}`} />
          <KpiTile icon="resize" label="Rent range" value={`${Math.round((overview?.minRentNpr || 0) / 1000)}k–${Math.round((overview?.maxRentNpr || 0) / 1000)}k`} />
        </View>
        <View style={styles.kpiRow3}>
          <MiniKpi label="Dataset" value={data?.datasetListingCount ?? 850} />
          <MiniKpi label="App listings" value={data?.appListingCount ?? 0} hint={`${data?.liveListingCount || 0} live`} />
          <MiniKpi label="App avg" value={`Rs.${(data?.appAvgRentNpr || 0).toLocaleString()}`} />
        </View>
      </View>

      <PricePredictionCard
        appAvgRent={data?.appAvgRentNpr}
        datasetAvgRent={data?.datasetAvgRentNpr}
      />

      {/* Rent trend */}
      <ChartCard
        title="Rent trend by listing year"
        subtitle={
          trendMode === "2026"
            ? "Inflation-adjusted to 2026 NPR (comparable across years)"
            : "Nominal rent when each listing was posted"
        }
        badge={trendMode === "2026" ? "2026 equiv." : "Nominal"}
      >
        <View style={styles.toggleRow}>
          <TogglePill active={trendMode === "2026"} label="2026 equivalent" onPress={() => onTrendModeChange("2026")} />
          <TogglePill active={trendMode === "nominal"} label="Nominal" onPress={() => onTrendModeChange("nominal")} />
        </View>
        <RentTrendLineChart data={trendData} />
        <View style={styles.yearGrid}>
          {(trendData || []).map((y) => (
            <View key={y.year} style={styles.yearCard}>
              <Text style={styles.yearLabel}>{y.year}</Text>
              <Text style={styles.yearRent}>Rs.{(y.avgRent || 0).toLocaleString()}</Text>
              <Text style={styles.yearCount}>{y.count} listings</Text>
            </View>
          ))}
        </View>
      </ChartCard>

      {/* Cities */}
      <ChartCard title="Average rent by city" subtitle="2026 NPR · from nepal_rentals.csv" badge="7 cities">
        <CityRentBarChart data={data?.rentByCityChart} />
        <DemandHeatmap cityData={cityHeatmap} />
        <View style={styles.rankList}>
          {(data?.rentByCityChart || []).map((c, i) => (
            <View key={c.city} style={styles.rankRow}>
              <Text style={styles.rankNum}>{i + 1}</Text>
              <Text style={styles.rankCity}>{c.city}</Text>
              <Text style={styles.rankVal}>Rs.{c.avgRent?.toLocaleString()}</Text>
              <Text style={styles.rankCount}>{c.count}</Text>
            </View>
          ))}
        </View>
      </ChartCard>

      {/* Property types */}
      <ChartCard title="Rent by property type" subtitle="House · Villa · Apartment · Flat (2026 NPR)" badge="Dataset">
        <TypeRentBarChart data={data?.rentByTypeChart} />
        <View style={styles.breakdownWrap}>
          <RentTypeBreakdown rentByType={datasetRentByType} />
        </View>
      </ChartCard>

      <ChartCard title="Dataset composition" subtitle={`Share of ${ds?.total_listings ?? 850} records by type`}>
        <TypePieChart data={data?.datasetTypeChart} />
        <View style={styles.legend}>
          {(data?.datasetTypeChart || []).map((t) => (
            <View key={t.name} style={styles.legendRow}>
              <Text style={styles.legendName}>{t.name}</Text>
              <Text style={styles.legendVal}>{t.count} ({Math.round((t.count / (ds?.total_listings || 1)) * 100)}%)</Text>
            </View>
          ))}
        </View>
      </ChartCard>

      {/* App vs dataset */}
      <ChartCard title="App catalog" subtitle="Live + sample listings (separate from ML training CSV)">
        {data?.appListingCount > 0 ? (
          <>
            <Text style={styles.compareLine}>
              App avg Rs.{data?.appAvgRentNpr?.toLocaleString()}/mo vs dataset Rs.
              {data?.datasetAvgRentNpr?.toLocaleString()}/mo
            </Text>
            <TypePieChart data={data?.appTypeChart} />
          </>
        ) : (
          <View style={styles.emptyBox}>
            <Ionicons name="home-outline" size={28} color={colors.textMuted} />
            <Text style={styles.emptyBoxText}>Post listings from the Add tab to compare with market data</Text>
          </View>
        )}
      </ChartCard>

      {/* District explorer */}
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>District explorer</Text>
        <Text style={styles.sectionSub}>Catalog + AI estimates · tap to compare types</Text>
      </View>
      <MapDistrictSlider
        districts={data?.districtChart || []}
        selectedId={selected?.id}
        onSelect={onSelectDistrict}
      />
      {selected ? (
        <ChartCard title={selected.district} subtitle={`${selected.listingCount} in app catalog`} badge="Selected">
          <RentByTypeChart rentByType={selected.rentByType} />
          <RentTypeBreakdown rentByType={selected.rentByType} />
          <TouchableOpacity
            style={styles.mapBtn}
            onPress={() => navigation?.navigate?.("Main", {
              screen: "Maps",
              params: { focusDistrictId: selected.id },
            })}
          >
            <Ionicons name="map" size={18} color="#fff" />
            <Text style={styles.mapBtnText}>View on map</Text>
          </TouchableOpacity>
        </ChartCard>
      ) : (
        <Text style={styles.hint}>Select a district above to see rent by type</Text>
      )}

      {/* Bookings */}
      <ChartCard
        title="Bookings"
        subtitle={data?.hasBookingRevenue ? "Revenue from confirmed & pending stays" : "No booking revenue yet"}
      >
        {data?.hasBookingRevenue ? (
          <>
            <RevenueLineChart data={data.revenueTrend} />
            <View style={styles.bookingGrid}>
              <BookingPill label="Total" value={data?.bookingStats?.total} />
              <BookingPill label="Confirmed" value={data?.bookingStats?.confirmed} />
              <BookingPill label="Pending" value={data?.bookingStats?.pending} />
              <BookingPill label="Revenue" value={`Rs.${(data?.bookingStats?.totalRevenue || 0).toLocaleString()}`} />
            </View>
          </>
        ) : (
          <View style={styles.emptyBox}>
            <Ionicons name="calendar-outline" size={28} color={colors.textMuted} />
            <Text style={styles.emptyBoxText}>
              Book a property from Maps or listing details — revenue stats appear here after stays are recorded.
            </Text>
          </View>
        )}
      </ChartCard>

      {/* ML */}
      <ChartCard title="ML model accuracy" subtitle="Trained on nepal_rentals.csv · 850 rows" badge="ML">
        <MetricsComparisonChart metrics={metrics} />
        {metrics.length === 0 ? (
          <Text style={styles.mlHint}>Run npm run api and npm run ml:train to load live metrics</Text>
        ) : (
          metrics.map((m) => (
            <View key={m.model} style={styles.metricRow}>
              <Text style={styles.metricName}>{m.model}</Text>
              <Text style={styles.metricVals}>
                R² {(Number(m.r2) * 100).toFixed(1)}% · RMSE {m.rmse} · MAE {m.mae}
              </Text>
            </View>
          ))
        )}
      </ChartCard>

      <Text style={styles.footer}>
        Data source: {ds?.source_file || "backend/ml/data/nepal_rentals.csv"} · Updated {ds?.generated_at?.slice(0, 10) || "—"}
      </Text>
    </ScrollView>
  );
}

function KpiTile({ icon, label, value }) {
  return (
    <View style={styles.kpiTile}>
      <Ionicons name={icon} size={16} color={colors.primary} />
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={styles.kpiValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function MiniKpi({ label, value, hint }) {
  return (
    <View style={styles.miniKpi}>
      <Text style={styles.miniKpiLabel}>{label}</Text>
      <Text style={styles.miniKpiValue} numberOfLines={1}>{value}</Text>
      {hint ? <Text style={styles.miniKpiHint}>{hint}</Text> : null}
    </View>
  );
}

function TogglePill({ active, label, onPress }) {
  return (
    <TouchableOpacity style={[styles.toggle, active && styles.toggleActive]} onPress={onPress}>
      <Text style={[styles.toggleText, active && styles.toggleTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function BookingPill({ label, value }) {
  return (
    <View style={styles.bookingPill}>
      <Text style={styles.bookingPillVal}>{value ?? 0}</Text>
      <Text style={styles.bookingPillLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.sm, paddingBottom: 56 },
  hero: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  heroBrand: { fontSize: 11, fontWeight: "800", color: colors.primary, letterSpacing: 0.5 },
  heroTitle: { ...typography.h2, color: colors.text, marginTop: 2 },
  heroBadge: {
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.primaryLight,
  },
  heroBadgeText: { fontSize: 9, fontWeight: "800", color: colors.text },
  heroSub: { fontSize: 12, color: colors.textSecondary, marginTop: 8, lineHeight: 17 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: spacing.md },
  kpiTile: {
    width: "47%",
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: 12,
    gap: 4,
  },
  kpiLabel: { fontSize: 10, fontWeight: "700", color: colors.textMuted },
  kpiValue: { fontSize: 14, fontWeight: "800", color: colors.text },
  kpiRow3: { flexDirection: "row", gap: 8, marginTop: 8 },
  miniKpi: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    padding: 8,
    alignItems: "center",
  },
  miniKpiLabel: { fontSize: 9, fontWeight: "700", color: colors.textMuted },
  miniKpiValue: { fontSize: 12, fontWeight: "800", color: colors.primary, marginTop: 2 },
  miniKpiHint: { fontSize: 8, color: colors.textMuted, marginTop: 2 },
  toggleRow: { flexDirection: "row", gap: 8, paddingHorizontal: spacing.md, marginBottom: 4, alignSelf: "stretch" },
  toggle: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  toggleActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  toggleText: { fontSize: 11, fontWeight: "700", color: colors.text },
  toggleTextActive: { color: colors.onPrimary },
  yearGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    alignSelf: "stretch",
  },
  yearCard: {
    width: "30%",
    minWidth: 96,
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    padding: 8,
    alignItems: "center",
  },
  yearLabel: { fontSize: 11, fontWeight: "800", color: colors.textMuted },
  yearRent: { fontSize: 12, fontWeight: "800", color: colors.primary, marginTop: 4 },
  yearCount: { fontSize: 9, color: colors.textMuted, marginTop: 2 },
  rankList: { alignSelf: "stretch", paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  rankRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rankNum: { width: 22, fontWeight: "800", color: colors.textMuted, fontSize: 12 },
  rankCity: { flex: 1, fontWeight: "700", color: colors.text, fontSize: 13 },
  rankVal: { fontWeight: "700", color: colors.primary, fontSize: 12, marginRight: 8 },
  rankCount: { fontSize: 10, color: colors.textMuted, width: 28, textAlign: "right" },
  breakdownWrap: { alignSelf: "stretch", paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  legend: { alignSelf: "stretch", paddingHorizontal: spacing.md, paddingBottom: spacing.sm, gap: 6 },
  legendRow: { flexDirection: "row", justifyContent: "space-between" },
  legendName: { fontWeight: "700", color: colors.text, fontSize: 12 },
  legendVal: { color: colors.textSecondary, fontSize: 12 },
  compareLine: {
    fontSize: 12,
    color: colors.textSecondary,
    paddingHorizontal: spacing.md,
    marginBottom: 4,
    alignSelf: "stretch",
  },
  emptyBox: {
    height: 120,
    width: "90%",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  emptyBoxText: { fontSize: 12, color: colors.textMuted, textAlign: "center", lineHeight: 17 },
  sectionHead: { paddingHorizontal: spacing.lg, marginTop: spacing.sm, marginBottom: 8 },
  sectionTitle: { ...typography.h2, color: colors.text },
  sectionSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  hint: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: "center",
    marginBottom: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  mapBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    paddingVertical: 14,
    borderRadius: radius.md,
    alignSelf: "stretch",
  },
  mapBtnText: { color: colors.onPrimary, fontWeight: "800", fontSize: 14 },
  bookingGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    alignSelf: "stretch",
  },
  bookingPill: {
    width: "47%",
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: 12,
    alignItems: "center",
  },
  bookingPillVal: { fontSize: 16, fontWeight: "800", color: colors.primary },
  bookingPillLabel: { fontSize: 10, color: colors.textMuted, marginTop: 4 },
  metricRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignSelf: "stretch",
  },
  metricName: { fontSize: 12, fontWeight: "700", color: colors.text },
  metricVals: { fontSize: 10, color: colors.textSecondary },
  mlHint: { fontSize: 11, color: colors.textMuted, padding: spacing.md, textAlign: "center" },
  footer: {
    fontSize: 10,
    color: colors.textMuted,
    textAlign: "center",
    paddingHorizontal: spacing.lg,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
});
