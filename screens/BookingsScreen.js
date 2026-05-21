import { useEffect, useState } from "react";
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from "react-native";
import { GradientHeader } from "../components/ui/GradientHeader";
import { auth } from "../config/firebase";
import { subscribeToUserBookings } from "../services/bookingService";
import { formatDisplayDate, formatDisplayTime } from "../helpers/bookingDates";
import { colors, spacing, radius, typography, shadows } from "../theme";

const STATUS_COLORS = {
  pending: colors.warning,
  confirmed: colors.success,
  cancelled: colors.danger,
};

export default function BookingsScreen({ navigation }) {
  const [bookings, setBookings] = useState([]);
  const uid = auth.currentUser?.uid;

  useEffect(() => {
    if (!uid) return;
    return subscribeToUserBookings(uid, setBookings);
  }, [uid]);

  return (
    <View style={styles.screen}>
      <GradientHeader title="My Bookings" subtitle={`${bookings.length} reservations`} />
      <FlatList
        data={bookings}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>No bookings yet. Book from Maps or any listing.</Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.card, shadows.card]}
            onPress={() => item.listingId && navigation.navigate("ListingDetail", { listingId: item.listingId })}
          >
            <Text style={styles.title}>{item.listingTitle || "Rental"}</Text>
            <Text style={styles.dateLabel}>Check-in → Check-out</Text>
            <Text style={styles.dates}>
              {formatDate(item.checkInDate || item.startDate)}
              {item.checkInTimeLabel ? ` · ${item.checkInTimeLabel}` : formatCheckInTime(item)}
              {" → "}
              {formatDate(item.checkOutDate || item.endDate)}
            </Text>
            {item.nights != null && (
              <Text style={styles.nights}>{item.nights} night{item.nights !== 1 ? "s" : ""}</Text>
            )}
            <View style={styles.footer}>
              <Text style={styles.price}>Rs. {item.totalCost?.toLocaleString()}</Text>
              <View style={[styles.badge, { backgroundColor: STATUS_COLORS[item.status] || colors.textMuted }]}>
                <Text style={styles.badgeText}>{item.status}</Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

function formatDate(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(d.getTime())) return "—";
  return formatDisplayDate(d);
}

function formatCheckInTime(item) {
  const raw = item.checkInTime || item.checkInDate || item.startDate;
  if (!raw) return "";
  const d = raw.toDate ? raw.toDate() : new Date(raw);
  if (isNaN(d.getTime())) return "";
  const time = formatDisplayTime(d);
  return time ? ` · ${time}` : "";
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md },
  title: { ...typography.h3, color: colors.text },
  dateLabel: { fontSize: 10, color: colors.textMuted, marginTop: 6, fontWeight: "600" },
  dates: { color: colors.text, marginTop: 2, fontWeight: "600" },
  nights: { fontSize: 12, color: colors.primary, marginTop: 4, fontWeight: "600" },
  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 12 },
  price: { fontSize: 18, fontWeight: "800", color: colors.primary },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40 },
});
