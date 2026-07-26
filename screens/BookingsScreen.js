import { useEffect, useState } from "react";
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from "react-native";
import { GradientHeader } from "../components/ui/GradientHeader";
import { auth } from "../config/firebase";
import { subscribeToUserBookings, cancelBooking } from "../services/bookingService";
import { formatDisplayDate, formatDisplayTime } from "../helpers/bookingDates";
import { colors, spacing, radius, typography, shadows } from "../theme";
import { showAlert } from "../helpers/showAlert";

const STATUS_COLORS = {
  pending: colors.warning,
  payment_pending: colors.warning,
  pending_verification: colors.warning,
  confirmed: colors.success,
  rejected: colors.danger,
  cancelled: colors.danger,
};

const STATUS_LABELS = {
  pending: "Pending",
  payment_pending: "Payment pending",
  pending_verification: "Pending",
  confirmed: "Confirmed",
  rejected: "Rejected",
  cancelled: "Cancelled",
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
            onPress={() => {
              if (item.status === "payment_pending" || item.status === "pending_verification") {
                navigation.navigate("Payment", {
                  bookingId: item.id,
                  bookingMeta: item,
                });
              } else if (item.listingId) {
                navigation.navigate("ListingDetail", { listingId: item.listingId });
              }
            }}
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
                <Text style={styles.badgeText}>{STATUS_LABELS[item.status] || item.status}</Text>
              </View>
            </View>
            {item.status === "rejected" ? (
              <View style={styles.rejectionBox}>
                <Text style={styles.rejectionTitle}>Payment rejected</Text>
                <Text style={styles.rejectionText}>
                  {item.rejectionReason || "The seller rejected this payment. Please contact the seller or book again."}
                </Text>
              </View>
            ) : null}
            {(item.status === "pending_verification" || item.status === "payment_pending") ? (
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={(event) => {
                  event.stopPropagation();
                  showAlert(
                    "Cancel booking",
                    "Remove this booking from your list?",
                    [
                      { text: "Keep", style: "cancel" },
                      {
                        text: "Cancel",
                        style: "destructive",
                        onPress: async () => {
                          await cancelBooking(item.id, { cancelledBy: "buyer", reason: "Cancelled by buyer" });
                        },
                      },
                    ]
                  );
                }}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            ) : null}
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
  cancelBtn: { marginTop: spacing.sm, alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.full, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  cancelText: { color: colors.danger, fontWeight: "700", fontSize: 12 },
  rejectionBox: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.dangerLight || "#FDECEC", borderWidth: 1, borderColor: colors.danger },
  rejectionTitle: { color: colors.danger, fontWeight: "800", marginBottom: 4 },
  rejectionText: { color: colors.textSecondary },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40 },
});
