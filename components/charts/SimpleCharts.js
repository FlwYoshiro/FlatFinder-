import { View, Text, StyleSheet, useWindowDimensions } from "react-native";
import { BarChart, LineChart, PieChart } from "react-native-chart-kit";
import { colors, radius } from "../../theme";

const chartConfig = {
  backgroundColor: colors.surface,
  backgroundGradientFrom: colors.surface,
  backgroundGradientTo: colors.surface,
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(29, 185, 84, ${opacity})`,
  labelColor: () => colors.textSecondary,
  style: { borderRadius: radius.md },
  propsForBackgroundLines: { stroke: colors.border },
};

function useChartWidth() {
  const { width } = useWindowDimensions();
  return Math.max(320, width - 48);
}

export function CityRentBarChart({ data }) {
  const width = useChartWidth();
  if (!data?.length) return <EmptyChart message="No city data" />;
  return (
    <BarChart
      data={{
        labels: data.map((d) => String(d?.city || d?.name || "—").slice(0, 8)),
        datasets: [{ data: data.map((d) => Number(d?.avgRent ?? d?.avg_rent_2026_npr ?? 0) || 0) }],
      }}
      width={width}
      height={200}
      chartConfig={chartConfig}
      style={styles.chart}
      yAxisLabel="Rs "
      formatYLabel={(v) => `${Math.round(Number(v) / 1000)}k`}
      fromZero
    />
  );
}

export function RentBarChart({ data }) {
  return <CityRentBarChart data={data} />;
}

export function TypeRentBarChart({ data }) {
  const width = useChartWidth();
  if (!data?.length) return <EmptyChart message="No type data" />;
  return (
    <BarChart
      data={{
        labels: data.map((d) => String(d?.type || d?.name || "—").slice(0, 6)),
        datasets: [{ data: data.map((d) => Number(d?.avgRent || 0) || 0) }],
      }}
      width={width}
      height={200}
      chartConfig={chartConfig}
      style={styles.chart}
      yAxisLabel="Rs "
      fromZero
    />
  );
}

export function RevenueLineChart({ data }) {
  const width = useChartWidth();
  if (!data?.length) return <EmptyChart message="No revenue data" />;
  return (
    <LineChart
      data={{
        labels: data.map((d) => String(d?.month || d?.year || "—").slice(0, 6)),
        datasets: [{ data: data.map((d) => Number(d?.revenue || 0) || 0), strokeWidth: 2 }],
      }}
      width={width}
      height={200}
      chartConfig={{ ...chartConfig, color: () => colors.accent }}
      style={styles.chart}
      bezier
      yAxisLabel="Rs "
      fromZero
    />
  );
}

/** Avg monthly rent trend (NPR) — not booking revenue */
export function RentTrendLineChart({ data }) {
  const width = useChartWidth();
  if (!data?.length) return <EmptyChart message="No rent trend data" />;
  const values = data.map((d) => Number(d?.avgRent || d?.revenue || 0) || 0);
  const labels = data.map((d) => String(d?.year || d?.month || "—").slice(0, 6));
  return (
    <LineChart
      data={{
        labels,
        datasets: [{ data: values, strokeWidth: 2 }],
      }}
      width={width}
      height={200}
      chartConfig={chartConfig}
      style={styles.chart}
      bezier
      yAxisLabel="Rs "
      formatYLabel={(v) => `${Math.round(Number(v) / 1000)}k`}
      fromZero
    />
  );
}

/** Rent by property type — horizontal bars */
export function RentByTypeChart({ rentByType }) {
  const width = useChartWidth();
  if (!rentByType?.length) return <EmptyChart message="Select a district" />;
  return (
    <BarChart
      data={{
        labels: rentByType.map((r) => String(r?.type || "—").slice(0, 4)),
        datasets: [{ data: rentByType.map((r) => Number(r?.avgRent || 0) || 0) }],
      }}
      width={width}
      height={200}
      chartConfig={chartConfig}
      style={styles.chart}
      yAxisLabel="Rs "
      formatYLabel={(v) => `${Math.round(Number(v) / 1000)}k`}
      fromZero
    />
  );
}

export function TypePieChart({ data }) {
  const width = useChartWidth();
  if (!data?.length) return <EmptyChart message="No type data" />;
  const palette = ["#1DB954", "#3B82F6", "#8B5CF6", "#F59E0B", "#EF4444", "#06B6D4"];
  return (
    <PieChart
      data={data.map((d, i) => ({
        name: String(d?.name || d?.property_type || d?.type || "Other").slice(0, 10),
        population: Number(d?.count ?? d?.value ?? 1) || 1,
        color: palette[i % palette.length],
        legendFontColor: colors.textSecondary,
        legendFontSize: 11,
      }))}
      width={width}
      height={180}
      chartConfig={chartConfig}
      accessor="population"
      backgroundColor="transparent"
      paddingLeft="12"
      style={styles.chart}
    />
  );
}

export function MetricsComparisonChart({ metrics }) {
  const width = useChartWidth();
  if (!metrics?.length) return <EmptyChart message="Train ML models to see metrics" />;
  return (
    <BarChart
      data={{
        labels: metrics.map((m) => String(m?.model || "").replace("_", "\n").slice(0, 8)),
        datasets: [{ data: metrics.map((m) => Math.max(0, Number(m?.r2 ?? 0) * 100)) }],
      }}
      width={width}
      height={200}
      chartConfig={{ ...chartConfig, color: () => colors.success }}
      style={styles.chart}
      yAxisSuffix="%"
      fromZero
    />
  );
}

/** Heatmap-style grid for demand by city */
export function DemandHeatmap({ cityData }) {
  if (!cityData?.length) return <EmptyChart message="No demand heatmap data" />;
  const max = Math.max(...cityData.map((c) => Number(c?.avgRent || c?.count || 1)));
  return (
    <View style={styles.heatmap}>
      {cityData.map((cell) => {
        const intensity = (Number(cell?.avgRent || cell?.count || 0)) / max;
        const bg = `rgba(79, 70, 229, ${0.15 + intensity * 0.75})`;
        return (
          <View key={String(cell?.city || Math.random())} style={[styles.heatCell, { backgroundColor: bg }]}> 
            <Text style={styles.heatCity}>{cell?.city || '—'}</Text>
            <Text style={styles.heatValue}>Rs.{(Number(cell?.avgRent) || Number(cell?.count) || 0).toLocaleString()}</Text>
          </View>
        );
      })}
    </View>
  );
}

function EmptyChart({ message }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyText}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { marginVertical: 8, borderRadius: radius.md, marginHorizontal: 4 },
  empty: {
    height: 140,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
    borderRadius: radius.md,
    marginVertical: 8,
  },
  emptyText: { color: colors.textMuted, fontSize: 13, textAlign: "center", paddingHorizontal: 16 },
  heatmap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 8,
    paddingBottom: 8,
    width: "100%",
  },
  heatCell: { width: "47%", padding: 12, borderRadius: radius.md },
  heatCity: { fontWeight: "700", color: colors.text, fontSize: 13 },
  heatValue: { color: colors.textSecondary, marginTop: 4, fontSize: 12 },
});
