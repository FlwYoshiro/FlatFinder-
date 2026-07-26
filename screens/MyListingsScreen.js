import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
  Image,
  Modal,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "../config/firebase";
import { deleteListing } from "../services/firestoreService";
import { subscribeToMyLiveListings } from "../services/liveListingsService";
import { subscribeToSellerBookings, reviewBookingPayment } from "../services/bookingService";
import { GradientHeader } from "../components/ui/GradientHeader";
import { ListingImage } from "../components/ListingImage";
import { showAlert } from "../helpers/showAlert";
import { colors, spacing, radius, typography, shadows } from "../theme";

const STATUS_COLORS = {
  pending: colors.warning,
  pending_verification: colors.warning,
  confirmed: colors.success,
  rejected: colors.danger,
};

export default function MyListingsScreen({ navigation }) {
  const uid = auth.currentUser?.uid;
  const [listings, setListings] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");

  useEffect(() => {
    if (!uid) {
      setLoading(false);
      return;
    }
    const unsub = subscribeToMyLiveListings(uid, (data) => {
      setListings(data);
      setLoading(false);
    });
    return unsub;
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    return subscribeToSellerBookings(uid, setBookings);
  }, [uid]);

  const pendingPaymentRequests = bookings.filter((booking) => {
    const hasUploadedProof = Boolean(booking.paymentSubmittedAt || booking.paymentDetails?.screenshot);
    return hasUploadedProof && booking.status === "pending_verification";
  });

  const paymentHistory = bookings.filter((booking) => {
    const hasUploadedProof = Boolean(booking.paymentSubmittedAt || booking.paymentDetails?.screenshot);
    return hasUploadedProof && (booking.status === "confirmed" || booking.status === "rejected");
  });

  const handleDelete = (listingId, title) => {
    showAlert(
      "Delete listing",
      `Remove "${title}"? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteListing(listingId);
          },
        },
      ]
    );
  };

  const handleApprovePayment = (booking) => {
    showAlert(
      "Approve payment",
      `Confirm payment for ${booking.listingTitle || "this property"}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Approve",
          onPress: async () => {
            setReviewing(booking.id);
            try {
              await reviewBookingPayment(booking.id, "confirmed", { reviewedBy: uid });
              showAlert("Approved", "The booking is now confirmed.");
            } catch (err) {
              showAlert("Could not approve", err?.message || "Please try again.");
            } finally {
              setReviewing(null);
            }
          },
        },
      ]
    );
  };

  const openRejectPayment = (booking) => {
    setRejecting(booking);
    setRejectionReason("");
  };

  const confirmRejectPayment = async () => {
    if (!rejecting) return;
    setReviewing(rejecting.id);
    try {
      await reviewBookingPayment(rejecting.id, "rejected", {
        reviewedBy: uid,
        reason: rejectionReason.trim(),
      });
      setRejecting(null);
      setRejectionReason("");
      showAlert("Rejected", "The buyer will see the rejection reason in My Bookings.");
    } catch (err) {
      showAlert("Could not reject", err?.message || "Please try again.");
    } finally {
      setReviewing(null);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <GradientHeader
        title="My listings"
        subtitle={`${listings.length} posted | ${pendingPaymentRequests.length} payment requests`}
        onBack={() => navigation.goBack()}
      />
      <Text style={styles.hint}>Tap a listing to edit | trash to remove</Text>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          <Text style={styles.sectionTitle}>Listings</Text>
          {listings.length === 0 ? (
            <Text style={styles.empty}>You have not posted any listings yet.</Text>
          ) : listings.map((item) => (
            <View key={item.id} style={styles.card}>
              <ListingImage listing={item} style={styles.thumb} />
              <TouchableOpacity
                style={styles.info}
                onPress={() => navigation.navigate("EditListing", { listing: item })}
              >
                <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.cardMeta}>
                  Rs.{item.price?.toLocaleString()}/mo | {item.district || item.city}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(item.id, item.title)}>
                <Ionicons name="trash-outline" size={22} color={colors.danger} />
              </TouchableOpacity>
            </View>
          ))}

          <Text style={[styles.sectionTitle, styles.sectionGap]}>Payment Requests</Text>
          {pendingPaymentRequests.length === 0 ? (
            <Text style={styles.emptyInline}>No pending payment requests.</Text>
          ) : pendingPaymentRequests.map((booking) => (
            <PaymentRequestCard
              key={booking.id}
              booking={booking}
              pending
              reviewing={reviewing === booking.id}
              onPreview={setPreviewImage}
              onApprove={() => handleApprovePayment(booking)}
              onReject={() => openRejectPayment(booking)}
            />
          ))}

          <Text style={[styles.sectionTitle, styles.sectionGap]}>Payment History</Text>
          {paymentHistory.length === 0 ? (
            <Text style={styles.emptyInline}>Reviewed payments will appear here.</Text>
          ) : paymentHistory.map((booking) => (
            <PaymentRequestCard
              key={booking.id}
              booking={booking}
              reviewing={false}
              onPreview={setPreviewImage}
            />
          ))}
        </ScrollView>
      )}

      <Modal visible={Boolean(previewImage)} transparent animationType="fade" onRequestClose={() => setPreviewImage(null)}>
        <View style={styles.previewOverlay}>
          <TouchableOpacity style={styles.previewClose} onPress={() => setPreviewImage(null)}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          {previewImage ? <Image source={{ uri: previewImage }} style={styles.previewImage} resizeMode="contain" /> : null}
        </View>
      </Modal>

      <Modal visible={Boolean(rejecting)} transparent animationType="slide" onRequestClose={() => setRejecting(null)}>
        <View style={styles.rejectOverlay}>
          <View style={styles.rejectSheet}>
            <Text style={styles.rejectTitle}>Reject payment</Text>
            <Text style={styles.rejectSubtitle}>Add an optional reason for the buyer.</Text>
            <TextInput
              value={rejectionReason}
              onChangeText={setRejectionReason}
              placeholder="Reason, for example unclear screenshot"
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.reasonInput}
            />
            <View style={styles.rejectActions}>
              <TouchableOpacity style={styles.secondaryAction} onPress={() => setRejecting(null)}>
                <Text style={styles.secondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.rejectAction} onPress={confirmRejectPayment} disabled={Boolean(reviewing)}>
                <Text style={styles.rejectActionText}>{reviewing ? "Rejecting..." : "Reject"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function PaymentRequestCard({ booking, pending, reviewing, onPreview, onApprove, onReject }) {
  const screenshotUri = getScreenshotUri(booking);
  const status = booking.status || booking.paymentStatus || "pending";
  const nights = booking.nights ?? nightsBetween(booking);

  return (
    <View style={[styles.paymentCard, shadows.card]}>
      <View style={styles.paymentHeader}>
        <Text style={styles.paymentTitle}>{booking.listingTitle || "Rental"}</Text>
        <View style={[styles.badge, { backgroundColor: STATUS_COLORS[status] || colors.textMuted }]}>
          <Text style={styles.badgeText}>{statusLabel(status)}</Text>
        </View>
      </View>
      <InfoRow label="Buyer" value={booking.buyerName || booking.buyerId || "Unknown"} />
      <InfoRow label="Property" value={booking.listingTitle || booking.listingId || "Rental"} />
      <InfoRow label="Check-in" value={formatDate(booking.checkInDate || booking.startDate)} />
      <InfoRow label="Check-out" value={formatDate(booking.checkOutDate || booking.endDate)} />
      <InfoRow label="Nights" value={`${nights} night${Number(nights) === 1 ? "" : "s"}`} />
      <InfoRow label="Total" value={`Rs. ${Number(booking.totalCost || 0).toLocaleString()}`} />
      <InfoRow label="Method" value={formatPaymentMethod(booking.paymentDetails)} />
      <InfoRow label="Submitted" value={formatDateTime(booking.paymentSubmittedAt || booking.paymentDetails?.completedAt)} />
      {booking.rejectionReason ? <InfoRow label="Reason" value={booking.rejectionReason} /> : null}
      {screenshotUri ? (
        <TouchableOpacity onPress={() => onPreview(screenshotUri)} activeOpacity={0.85}>
          <Image source={{ uri: screenshotUri }} style={styles.paymentScreenshot} />
          <Text style={styles.viewFull}>View full screen</Text>
        </TouchableOpacity>
      ) : (
        <Text style={styles.emptyInline}>No screenshot attached.</Text>
      )}
      {pending ? (
        <View style={styles.paymentActions}>
          <TouchableOpacity style={styles.approveBtn} onPress={onApprove} disabled={reviewing}>
            <Text style={styles.approveText}>{reviewing ? "Working..." : "Approve"}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.paymentRejectBtn} onPress={onReject} disabled={reviewing}>
            <Text style={styles.paymentRejectText}>Reject</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

function InfoRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value || "-"}</Text>
    </View>
  );
}

function getScreenshotUri(booking) {
  const screenshot = booking.paymentDetails?.screenshot;
  return screenshot?.base64 || screenshot?.uri || null;
}

function formatPaymentMethod(paymentDetails) {
  if (!paymentDetails?.method) return "-";
  return paymentDetails.methodValue ? `${paymentDetails.method}: ${paymentDetails.methodValue}` : paymentDetails.method;
}

function parseDate(value) {
  if (!value) return null;
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = parseDate(value);
  return date ? date.toLocaleDateString() : "-";
}

function formatDateTime(value) {
  const date = parseDate(value);
  return date ? date.toLocaleString() : "-";
}

function nightsBetween(booking) {
  const start = parseDate(booking.checkInDate || booking.startDate);
  const end = parseDate(booking.checkOutDate || booking.endDate);
  if (!start || !end) return 0;
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000));
}

function statusLabel(status) {
  if (status === "pending_verification") return "Pending";
  if (status === "confirmed") return "Confirmed";
  if (status === "rejected") return "Rejected";
  return status || "Pending";
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  hint: {
    fontSize: 12,
    color: colors.textMuted,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.sm,
    marginBottom: 8,
  },
  list: { padding: spacing.lg },
  sectionTitle: { ...typography.h3, color: colors.text, marginBottom: spacing.sm },
  sectionGap: { marginTop: spacing.lg },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 10,
    marginBottom: 10,
    gap: 10,
  },
  thumb: { width: 72, height: 72, borderRadius: radius.md },
  info: { flex: 1 },
  cardTitle: { fontWeight: "700", fontSize: 15 },
  cardMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40 },
  emptyInline: { color: colors.textMuted, marginBottom: spacing.sm },
  paymentCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  paymentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  paymentTitle: { ...typography.h3, color: colors.text, flex: 1 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
  infoRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md, paddingVertical: 4 },
  infoLabel: { color: colors.textMuted, flex: 0.42 },
  infoValue: { color: colors.text, flex: 0.58, textAlign: "right", fontWeight: "700" },
  paymentScreenshot: {
    width: "100%",
    height: 190,
    borderRadius: radius.md,
    marginTop: spacing.sm,
    backgroundColor: colors.background,
  },
  viewFull: { color: colors.primary, fontWeight: "700", marginTop: 6 },
  paymentActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  approveBtn: { flex: 1, backgroundColor: colors.success, alignItems: "center", paddingVertical: 12, borderRadius: radius.md },
  paymentRejectBtn: { flex: 1, backgroundColor: colors.danger, alignItems: "center", paddingVertical: 12, borderRadius: radius.md },
  approveText: { color: "#fff", fontWeight: "800" },
  paymentRejectText: { color: "#fff", fontWeight: "800" },
  previewOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.md,
  },
  previewClose: { position: "absolute", top: 48, right: 20, zIndex: 2, padding: 8 },
  previewImage: { width: "100%", height: "82%" },
  rejectOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  rejectSheet: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  rejectTitle: { ...typography.h3, color: colors.text },
  rejectSubtitle: { color: colors.textSecondary, marginTop: 4, marginBottom: spacing.md },
  reasonInput: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    color: colors.text,
    textAlignVertical: "top",
    backgroundColor: colors.background,
  },
  rejectActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  secondaryAction: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rejectAction: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.danger,
  },
  secondaryText: { color: colors.text, fontWeight: "800" },
  rejectActionText: { color: "#fff", fontWeight: "800" },
});
