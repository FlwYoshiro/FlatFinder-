import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { randomUUID } from "expo-crypto";
import { ref, uploadBytes } from "firebase/storage";
import { auth, storage } from "../config/firebase";
import { subscribeToBooking, submitPaymentProof } from "../services/bookingService";
import { paymentInstructions, hasPaymentInstructions } from "../config/paymentInstructions";
import { GlassCard } from "../components/ui/GlassCard";
import { GradientHeader } from "../components/ui/GradientHeader";
import { ListingImage } from "../components/ListingImage";
import { showAlert } from "../helpers/showAlert";
import { colors, spacing } from "../theme";

const MAX_PROOF_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function currency(value) {
  return `NPR ${Number(value || 0).toLocaleString("en-IN")}`;
}

function dateLabel(value) {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}

function statusMessage(status) {
  switch (status) {
    case "Awaiting Payment":
      return "Your request is reserved. Pay the advance and upload the transaction screenshot.";
    case "Payment Submitted":
      return "We received your payment screenshot. Your booking is not confirmed yet.";
    case "Under Verification":
      return "A platform operator is checking your submitted payment.";
    case "Payment Verified":
      return "Your advance has been verified. Final booking confirmation is still pending.";
    case "Booking Confirmed":
      return "Your payment was verified and the platform confirmed your booking.";
    case "Rejected":
      return "The payment could not be verified. Read the reason and submit a new screenshot.";
    default:
      return "This older booking does not include verifiable payment records.";
  }
}

export default function BookingDetailsScreen({ route, navigation }) {
  const { bookingId } = route.params || {};
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!bookingId) {
      setLoading(false);
      return undefined;
    }
    return subscribeToBooking(
      bookingId,
      (item) => {
        setBooking(item);
        setLoading(false);
      },
      (error) => {
        showAlert("Booking unavailable", error.message || "Could not load this booking.");
        setLoading(false);
      }
    );
  }, [bookingId]);

  const chooseScreenshot = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showAlert("Photo access needed", "Allow photo library access to choose your payment screenshot.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        const contentType = asset.mimeType || "";
        if (!ACCEPTED_TYPES.has(contentType)) {
          showAlert("Unsupported image", "Choose a JPEG, PNG, or WebP screenshot.");
          return;
        }
        if (asset.fileSize && asset.fileSize > MAX_PROOF_BYTES) {
          showAlert("Image too large", "Payment screenshots must be 10 MB or smaller.");
          return;
        }
        setSelectedImage(asset);
      }
    } catch (error) {
      showAlert("Could not open photos", error.message || "Please try again.");
    }
  };

  const uploadAndSubmit = async () => {
    if (!auth.currentUser?.uid || !booking) {
      showAlert("Sign in required", "Sign in to submit payment proof.");
      return;
    }
    if (!hasPaymentInstructions) {
      showAlert("Payment details unavailable", "The platform has not configured official payment instructions yet.");
      return;
    }
    if (!selectedImage) {
      showAlert("Choose a screenshot", "Select the completed transaction screenshot before submitting.");
      return;
    }
    if (!["Awaiting Payment", "Rejected"].includes(booking.status)) {
      showAlert("Already submitted", "Payment proof cannot be submitted again while this booking is being reviewed.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(selectedImage.uri);
      if (!response.ok) throw new Error("Could not read the selected payment screenshot.");
      const blob = await response.blob();
      if (!ACCEPTED_TYPES.has(blob.type) || blob.size <= 0 || blob.size > MAX_PROOF_BYTES) {
        throw new Error("Choose a valid JPEG, PNG, or WebP image up to 10 MB.");
      }

      const extension = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
      const proofPath = `payment-proofs/${auth.currentUser.uid}/${booking.id}/${randomUUID()}.${extension}`;
      const proofRef = ref(storage, proofPath);
      await uploadBytes(proofRef, blob, {
        contentType: blob.type,
        customMetadata: {
          userId: auth.currentUser.uid,
          bookingId: booking.id,
        },
      });
      await submitPaymentProof({ bookingId: booking.id, proofPath });
      setSelectedImage(null);
      showAlert("Payment submitted", "Your screenshot is with the platform for verification. This does not confirm the booking.");
    } catch (error) {
      showAlert("Payment submission failed", error.message || "Could not submit the screenshot.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <ActivityIndicator style={styles.loader} color={colors.primary} />;
  }
  if (!booking) {
    return (
      <View style={styles.screen}>
        <Text style={styles.missing}>Booking not found or you do not have access to it.</Text>
      </View>
    );
  }

  const property = booking.listingSnapshot || {
    title: booking.listingTitle,
    imageUrl: "",
  };
  const hasPaymentSnapshot =
    Number.isSafeInteger(booking.monthlyRent) &&
    Number.isSafeInteger(booking.advanceAmount) &&
    Number.isSafeInteger(booking.remainingBalance);
  const rent = hasPaymentSnapshot ? booking.monthlyRent : null;
  const advance = hasPaymentSnapshot ? booking.advanceAmount : null;
  const balance = hasPaymentSnapshot ? booking.remainingBalance : null;
  const canSubmit = hasPaymentSnapshot && ["Awaiting Payment", "Rejected"].includes(booking.status);
  const proofs = [...(booking.paymentProofs || [])].reverse();

  return (
    <View style={styles.screen}>
      <GradientHeader
        title="Booking details"
        subtitle="Your reservation and payment history"
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <GlassCard style={styles.propertyCard} contentStyle={styles.propertyRow}>
          <ListingImage listing={property} style={styles.propertyImage} />
          <View style={styles.propertyText}>
            <Text style={styles.propertyTitle}>{booking.listingTitle || property.title || "Rental property"}</Text>
            <Text style={styles.meta}>{property.district || property.city || "Nepal"}</Text>
            <Text style={styles.meta}>Move-in · {dateLabel(booking.moveInDate || booking.checkInDate)}</Text>
            <Text style={styles.meta}>Move-out · {dateLabel(booking.moveOutDate || booking.checkOutDate)}</Text>
          </View>
        </GlassCard>

        <GlassCard style={styles.statusCard}>
          <View style={styles.statusHeading}>
            <View style={styles.statusIcon}>
              <Ionicons
                name={booking.status === "Booking Confirmed" ? "checkmark-circle" : booking.status === "Rejected" ? "alert-circle" : "time"}
                size={23}
                color={booking.status === "Rejected" ? colors.danger : colors.accentBlue}
              />
            </View>
            <Text style={styles.statusTitle}>{booking.status || "Legacy booking"}</Text>
          </View>
          <Text style={styles.statusDescription}>{statusMessage(booking.status)}</Text>
          {booking.status === "Rejected" && booking.rejectionReason ? (
            <View style={styles.rejection}>
              <Text style={styles.rejectionLabel}>Reason from the verifier</Text>
              <Text style={styles.rejectionText}>{booking.rejectionReason}</Text>
            </View>
          ) : null}
        </GlassCard>

        <Text style={styles.sectionTitle}>Payment summary</Text>
        <GlassCard style={styles.paymentCard}>
          {hasPaymentSnapshot ? (
            <>
              <View style={styles.row}><Text style={styles.label}>Monthly rent</Text><Text style={styles.value}>{currency(rent)}</Text></View>
              <View style={styles.row}><Text style={styles.label}>Stay duration</Text><Text style={styles.value}>{booking.stayNights ? `${booking.stayNights} nights` : "—"}</Text></View>
              <View style={styles.row}><Text style={styles.label}>Total rent for stay</Text><Text style={styles.value}>{currency(booking.totalRentalPrice ?? rent)}</Text></View>
              <View style={[styles.row, styles.advanceRow]}><Text style={styles.advanceLabel}>Advance due · 25% of stay total</Text><Text style={styles.advanceValue}>{currency(advance)}</Text></View>
              <View style={styles.row}><Text style={styles.label}>Remaining balance · 75%</Text><Text style={styles.value}>{currency(balance)}</Text></View>
            </>
          ) : (
            <Text style={styles.meta}>This older booking predates payment verification. Its advance and balance are not available.</Text>
          )}
        </GlassCard>

        {canSubmit ? (
          <>
            <Text style={styles.sectionTitle}>Official payment instructions</Text>
            {hasPaymentInstructions ? (
              <GlassCard style={styles.instructionsCard}>
                <Text style={styles.provider}>{paymentInstructions.method}</Text>
                <View style={styles.row}><Text style={styles.label}>Pay to</Text><Text style={styles.instructionValue}>{paymentInstructions.payee}</Text></View>
                <View style={styles.row}><Text style={styles.label}>Payment details</Text><Text style={styles.instructionValue}>{paymentInstructions.account}</Text></View>
                <Text style={styles.instructions}>{paymentInstructions.instructions}</Text>
                <View style={styles.payAmount}><Text style={styles.payAmountLabel}>Advance to pay</Text><Text style={styles.payAmountValue}>{currency(advance)}</Text></View>
              </GlassCard>
            ) : (
              <GlassCard style={styles.warningCard}>
                <Text style={styles.warningTitle}>Payment details are not configured</Text>
                <Text style={styles.warningText}>The platform must configure its official payment method and recipient in the deployment environment. Do not send money to unverified accounts.</Text>
              </GlassCard>
            )}

            <Text style={styles.sectionTitle}>Upload transaction screenshot</Text>
            <GlassCard style={styles.uploadCard}>
              {selectedImage ? (
                <Image source={{ uri: selectedImage.uri }} style={styles.preview} resizeMode="cover" />
              ) : (
                <View style={styles.uploadPlaceholder}>
                  <Ionicons name="cloud-upload-outline" size={28} color={colors.accentBlue} />
                  <Text style={styles.uploadText}>Choose your completed payment screenshot</Text>
                  <Text style={styles.uploadHint}>JPEG, PNG or WebP · up to 10 MB</Text>
                </View>
              )}
              <TouchableOpacity style={styles.secondaryButton} onPress={chooseScreenshot} disabled={submitting}>
                <Text style={styles.secondaryText}>{selectedImage ? "Choose another screenshot" : "Choose screenshot"}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitButton, (!selectedImage || !hasPaymentInstructions || submitting) && styles.disabled]}
                onPress={uploadAndSubmit}
                disabled={!selectedImage || !hasPaymentInstructions || submitting}
              >
                {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Submit for verification</Text>}
              </TouchableOpacity>
              <Text style={styles.noConfirmation}>Uploading a screenshot never confirms a booking. An operator must verify the payment.</Text>
            </GlassCard>
          </>
        ) : null}

        <Text style={styles.sectionTitle}>Payment history</Text>
        {proofs.length === 0 ? (
          <GlassCard><Text style={styles.meta}>No payment screenshot has been submitted.</Text></GlassCard>
        ) : proofs.map((proof, index) => (
          <GlassCard key={`${proof.path || "proof"}-${index}`} style={styles.historyCard}>
            <View style={styles.historyRow}>
              <Ionicons name="receipt-outline" size={20} color={colors.accentBlue} />
              <View style={styles.historyCopy}>
                <Text style={styles.historyTitle}>Attempt {proofs.length - index}</Text>
                <Text style={styles.meta}>{proof.status || "Submitted"}{proof.rejectionReason ? ` · ${proof.rejectionReason}` : ""}</Text>
              </View>
            </View>
          </GlassCard>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: 80, gap: spacing.sm, maxWidth: 760, width: "100%", alignSelf: "center" },
  loader: { flex: 1, marginTop: 40 },
  missing: { padding: 28, textAlign: "center", color: colors.textSecondary },
  propertyCard: { marginBottom: 8 },
  propertyRow: { flexDirection: "row", alignItems: "center", gap: 14, padding: 12 },
  propertyImage: { width: 82, height: 82, borderRadius: 16, overflow: "hidden" },
  propertyText: { flex: 1 },
  propertyTitle: { color: colors.text, fontSize: 16, fontWeight: "800" },
  meta: { color: colors.textSecondary, fontSize: 12, marginTop: 5, lineHeight: 18 },
  statusCard: { marginBottom: 13 },
  statusHeading: { flexDirection: "row", alignItems: "center", gap: 10 },
  statusIcon: { width: 42, height: 42, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryMuted },
  statusTitle: { flex: 1, color: colors.text, fontSize: 17, fontWeight: "900" },
  statusDescription: { color: colors.textSecondary, lineHeight: 20, marginTop: 11 },
  rejection: { padding: 12, borderRadius: 14, marginTop: 12, backgroundColor: "rgba(185,56,56,0.08)" },
  rejectionLabel: { color: colors.danger, fontWeight: "900", fontSize: 11 },
  rejectionText: { color: colors.text, marginTop: 5, lineHeight: 19 },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: "900", marginTop: 8, marginBottom: 3 },
  paymentCard: { gap: 16 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  label: { color: colors.textSecondary, fontSize: 13, flex: 1 },
  value: { color: colors.text, fontSize: 13, fontWeight: "800" },
  advanceRow: { padding: 13, borderRadius: 14, backgroundColor: "rgba(37,136,244,0.10)" },
  advanceLabel: { flex: 1, color: colors.accentBlue, fontWeight: "800" },
  advanceValue: { color: colors.accentBlue, fontSize: 17, fontWeight: "900" },
  instructionsCard: { gap: 14 },
  provider: { color: colors.text, fontSize: 18, fontWeight: "900" },
  instructionValue: { maxWidth: "62%", color: colors.text, fontWeight: "700", textAlign: "right" },
  instructions: { color: colors.textSecondary, lineHeight: 20 },
  payAmount: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 13, flexDirection: "row", justifyContent: "space-between" },
  payAmountLabel: { color: colors.textSecondary, fontWeight: "700" },
  payAmountValue: { color: colors.accentBlue, fontWeight: "900", fontSize: 18 },
  warningCard: { borderColor: "rgba(183,121,31,0.35)" },
  warningTitle: { color: colors.warning, fontWeight: "900", fontSize: 15 },
  warningText: { color: colors.textSecondary, lineHeight: 20, marginTop: 7 },
  uploadCard: { gap: 12 },
  uploadPlaceholder: { alignItems: "center", justifyContent: "center", minHeight: 128, borderWidth: 1, borderColor: colors.border, borderStyle: "dashed", borderRadius: 16, padding: 16 },
  uploadText: { color: colors.text, fontWeight: "800", textAlign: "center", marginTop: 8 },
  uploadHint: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
  preview: { width: "100%", height: 210, borderRadius: 15 },
  secondaryButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 15, paddingVertical: 13, alignItems: "center" },
  secondaryText: { color: colors.text, fontWeight: "800" },
  submitButton: { minHeight: 50, backgroundColor: colors.primary, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  submitText: { color: colors.onPrimary, fontWeight: "900" },
  disabled: { opacity: 0.5 },
  noConfirmation: { color: colors.textMuted, fontSize: 11, lineHeight: 16, textAlign: "center" },
  historyCard: { marginBottom: 2 },
  historyRow: { flexDirection: "row", alignItems: "center", gap: 11 },
  historyCopy: { flex: 1 },
  historyTitle: { color: colors.text, fontWeight: "800" },
});
