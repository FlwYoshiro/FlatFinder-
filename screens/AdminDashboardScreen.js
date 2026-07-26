import { useEffect, useState } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl,
} from "react-native";
import { GradientHeader } from "../components/ui/GradientHeader";
import { RevenueLineChart } from "../components/charts/SimpleCharts";
import { DistrictRentSlider } from "../components/charts/DistrictRentSlider";
import { getDashboardAnalytics } from "../services/analyticsService";
import { subscribeToAllBookings, updateBookingStatus } from "../services/bookingService";
import { getListings } from "../services/firestoreService";
import { colors, spacing, radius, typography, shadows } from "../theme";

export default function AdminDashboardScreen() {
  const [analytics, setAnalytics] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [listingCount, setListingCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const [a, listings] = await Promise.all([
      getDashboardAnalytics(),
      getListings({ maxResults: 200 }),
    ]);
    setAnalytics(a);
    setListingCount(listings.length);
    setRefreshing(false);
  };

  useEffect(() => {
    load();
    const unsub = subscribeToAllBookings(setBookings);
    return unsub;
  }, []);

  return (
    <View style={styles.screen}>
      <GradientHeader title="Admin" subtitle="System overview & bookings" />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        <View style={styles.grid}>
          <AdminStat label="Users' listings" value={listingCount} />
          <AdminStat label="Bookings" value={bookings.length} />
          <AdminStat label="Confirmed" value={analytics?.bookingStats?.confirmed} />
          <AdminStat label="Revenue NPR" value={analytics?.bookingStats?.totalRevenue?.toLocaleString()} />
        </View>

        <Text style={styles.sectionTitle}>Booking management</Text>
        {bookings.slice(0, 8).map((b) => (
          <View key={b.id} style={[styles.bookingRow, shadows.card]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bookingTitle}>{b.listingTitle}</Text>
              <Text style={styles.bookingMeta}>Rs.{b.totalCost} · {b.status}</Text>
            </View>
            {b.status === "pending" && (
              <View style={styles.actions}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: colors.success }]}
                  onPress={() => updateBookingStatus(b.id, "confirmed")}
                >
                  <Text style={styles.actionText}>✓</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: colors.danger }]}
                  onPress={() => updateBookingStatus(b.id, "cancelled")}
                >
                  <Text style={styles.actionText}>✕</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))}

        <Text style={styles.sectionTitle}>Dataset market (2020–2026)</Text>
        <Text style={styles.datasetLine}>
          {analytics?.datasetListingCount ?? 850} records · avg Rs.
          {analytics?.datasetAvgRentNpr?.toLocaleString()}/mo (2026)
        </Text>
        {analytics?.hasBookingRevenue ? (
          <>
            <Text style={styles.sectionTitle}>Booking revenue</Text>
            <RevenueLineChart data={analytics?.revenueTrend} />
          </>
        ) : null}
        <DistrictRentSlider data={analytics?.districtChart} maxVisible={10} showRentOnBars />
      </ScrollView>
    </View>
  );
}

function AdminStat({ label, value }) {
  return (
    <View style={[styles.stat, shadows.card]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value ?? 0}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 48 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: spacing.lg },
  stat: { width: "47%", backgroundColor: colors.surface, borderRadius: radius.md, padding: 14 },
  statLabel: { fontSize: 11, color: colors.textMuted, textTransform: "uppercase" },
  statValue: { fontSize: 20, fontWeight: "800", color: colors.primary, marginTop: 4 },
  sectionTitle: { ...typography.h2, marginBottom: 12, color: colors.text },
  datasetLine: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.md },
  bookingRow: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.md, padding: 12, marginBottom: 8 },
  bookingTitle: { fontWeight: "600", color: colors.text },
  bookingMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  actions: { flexDirection: "row", gap: 6 },
  actionBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  actionText: { color: "#fff", fontWeight: "700" },
});
