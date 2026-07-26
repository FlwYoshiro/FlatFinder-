import { useEffect, useState } from "react";
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Image } from "react-native";
import { GradientHeader } from "../components/ui/GradientHeader";
import { auth } from "../config/firebase";
import { subscribeToSellerBookings, reviewBookingPayment, cancelBooking } from "../services/bookingService";
import { showAlert } from "../helpers/showAlert";
import { colors, spacing, radius, typography, shadows } from "../theme";

const STATUS_COLORS = {
  pending_verification: colors.warning,
  confirmed: colors.success,
  rejected: colors.danger,
  cancelled: colors.danger,
};

export default function SellerBookingsScreen() {
  const [bookings, setBookings] = useState([]);
  const uid = auth.currentUser?.uid;

  useEffect(() => {
    if (!uid) return;
    return subscribeToSellerBookings(uid, setBookings);
  }, [uid]);

  const handleReview = (booking, status) => {
    showAlert(
      status === "confirmed" ? "Accept payment" : "Reject payment",
      status === "confirmed"
        ? "Mark this payment as accepted and confirm the booking?"
        : "Reject this payment and notify the buyer?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: status === "confirmed" ? "Accept" : "Reject",
          style: status === "confirmed" ? "default" : "destructive",
          onPress: async () => {
            await reviewBookingPayment(booking.id, status, { reviewedBy: uid });
            showAlert("Updated", `Booking marked as ${statusLabel(status)}.`);
          },
        },
      ]
    );
  };

  const handleCancel = (booking) => {
    showAlert(
      "Cancel booking",
      "Remove this booking for both buyer and seller?",
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Cancel",
          style: "destructive",
          onPress: async () => {
            await cancelBooking(booking.id, { cancelledBy: "seller", reason: "Cancelled by seller" });
          },
        },
      ]
    );
  };

  return (
    <View style={styles.screen}>
      <GradientHeader title="Booked" subtitle={`${bookings.length} requests`} />
      <FlatList
        data={bookings}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>No bookings yet.</Text>}
        renderItem={({ item }) => {
          const screenshotUri = getScreenshotUri(item);
          return (
            <View style={[styles.card, shadows.card]}>
              <View style={styles.headerRow}>
                <Text style={styles.title}>{item.listingTitle || "Rental"}</Text>
                <View style={[styles.badge, { backgroundColor: STATUS_COLORS[item.status] || colors.textMuted }]}>
                  <Text style={styles.badgeText}>{statusLabel(item.status)}</Text>
                </View>
              </View>
              <Text style={styles.meta}>Buyer: {item.buyerName || item.buyerId || "Unknown"}</Text>
              <Text style={styles.meta}>Dates: {formatDate(item.checkInDate || item.startDate)} -> {formatDate(item.checkOutDate || item.endDate)}</Text>
              <Text style={styles.meta}>Nights: {item.nights ?? "-"}</Text>
              <Text style={styles.meta}>Amount: Rs. {Number(item.totalCost || 0).toLocaleString()}</Text>
              {item.paymentDetails?.method ? <Text style={styles.meta}>Method: {item.paymentDetails.method}</Text> : null}
              {item.paymentDetails?.methodValue ? <Text style={styles.meta}>Details: {item.paymentDetails.methodValue}</Text> : null}
              {item.rejectionReason ? <Text style={styles.meta}>Reason: {item.rejectionReason}</Text> : null}
              {screenshotUri ? <Image source={{ uri: screenshotUri }} style={styles.screenshot} /> : null}
              {item.status === "pending_verification" ? (
                <View style={styles.actions}>
                  <TouchableOpacity style={styles.acceptBtn} onPress={() => handleReview(item, "confirmed")}>
                    <Text style={styles.acceptText}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.rejectBtn} onPress={() => handleReview(item, "rejected")}>
                    <Text style={styles.rejectText}>Reject</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
              <TouchableOpacity style={styles.cancelBtn} onPress={() => handleCancel(item)}>
                <Text style={styles.cancelText}>Cancel booking</Text>
              </TouchableOpacity>
            </View>
          );
        }}
      />
    </View>
  );
}

function formatDate(value) {
  if (!value) return "-";
  const parsed = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(parsed.getTime()) ? "-" : parsed.toLocaleDateString();
}

function getScreenshotUri(item) {
  const screenshot = item.paymentDetails?.screenshot;
  return screenshot?.base64 || screenshot?.uri || null;
}

function statusLabel(status) {
  if (status === "pending_verification") return "Pending";
  if (status === "confirmed") return "Confirmed";
  if (status === "rejected") return "Rejected";
  return status || "Pending";
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.sm },
  title: { ...typography.h3, color: colors.text, flex: 1 },
  meta: { color: colors.textSecondary, marginTop: 3 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
  screenshot: { width: "100%", height: 180, borderRadius: radius.md, marginTop: spacing.sm },
  actions: { flexDirection: "row", gap: 10, marginTop: spacing.md },
  acceptBtn: { flex: 1, backgroundColor: colors.success, paddingVertical: 10, borderRadius: radius.md, alignItems: "center" },
  rejectBtn: { flex: 1, backgroundColor: colors.danger, paddingVertical: 10, borderRadius: radius.md, alignItems: "center" },
  acceptText: { color: "#fff", fontWeight: "700" },
  rejectText: { color: "#fff", fontWeight: "700" },
  cancelBtn: { marginTop: spacing.md, paddingVertical: 10, borderRadius: radius.md, alignItems: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  cancelText: { color: colors.text, fontWeight: "700" },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40 },
});
