import { useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Button } from "../components/Button";
import { submitBookingPayment } from "../services/bookingService";
import { showAlert } from "../helpers/showAlert";
import { colors, spacing, radius, typography, shadows } from "../theme";

export default function PaymentScreen({ route, navigation }) {
  const { bookingId, bookingMeta } = route.params || {};
  const [loading, setLoading] = useState(false);
  const [screenshot, setScreenshot] = useState(null);
  const [selectedMethod, setSelectedMethod] = useState(null);

  const handlePickScreenshot = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      return showAlert("Permission required", "Allow photo library access to upload a payment screenshot.");
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.4,
      base64: true,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      if (asset.base64?.length > 900000) {
        return showAlert("Image too large", "Choose a screenshot under 1 MB.");
      }
      setScreenshot({ uri: asset.uri, base64: `data:image/jpeg;base64,${asset.base64}` });
    }
  };

  const handlePaymentComplete = async () => {
    if (!bookingId) {
      return showAlert("Error", "Missing booking information.");
    }
    if (!selectedMethod) {
      return showAlert("Select payment method", "Choose one of the seller's payment methods before submitting.");
    }
    if (!screenshot?.uri) {
      return showAlert("Screenshot required", "Upload a payment screenshot to confirm your transfer.");
    }

    setLoading(true);
    try {
      await submitBookingPayment(bookingId, {
        method: selectedMethod.type,
        methodValue: selectedMethod.value,
        screenshot,
        amount: bookingMeta?.totalCost,
        listingId: bookingMeta?.listingId,
        buyerId: bookingMeta?.buyerId,
        sellerId: bookingMeta?.sellerId,
        completedAt: new Date().toISOString(),
      });
      showAlert("Submitted", "Your proof of payment has been sent to the seller for review.");
      navigation.goBack();
    } catch (err) {
      showAlert("Payment failed", err?.message || "Could not submit your payment confirmation.");
    } finally {
      setLoading(false);
    }
  };

  if (!bookingMeta) {
    return (
      <View style={styles.centered}>
        <Text style={styles.message}>Booking information is unavailable.</Text>
      </View>
    );
  }

  const paymentMethods = bookingMeta?.paymentMethods
    ? (Array.isArray(bookingMeta.paymentMethods) ? bookingMeta.paymentMethods : [bookingMeta.paymentMethods])
    : [];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Pay the landlord</Text>
        <Text style={styles.description}>Choose a payment method, pay outside the app, then upload a screenshot for review.</Text>
        <View style={[styles.card, shadows.card]}>
          <Text style={styles.label}>Property</Text>
          <Text style={styles.value}>{bookingMeta.listingTitle}</Text>
          <Text style={styles.label}>Total amount</Text>
          <Text style={[styles.value, styles.amount]}>Rs. {bookingMeta.totalCost?.toLocaleString()}</Text>
          <Text style={styles.label}>Check-in</Text>
          <Text style={styles.value}>{new Date(bookingMeta.checkInDate).toLocaleDateString()}</Text>
          <Text style={styles.label}>Status</Text>
          <Text style={styles.value}>Pending verification</Text>
        </View>

        <View style={[styles.card, shadows.card]}>
          <Text style={styles.sectionTitle}>Seller payment methods</Text>
          {paymentMethods.length === 0 ? (
            <Text style={styles.emptyText}>No payment methods were provided for this listing.</Text>
          ) : paymentMethods.map((method, index) => {
            const label = `${method.type}: ${method.value || "QR / bank / other details"}`;
            const selected = selectedMethod?.type === method.type && selectedMethod?.value === method.value;
            return (
              <TouchableOpacity
                key={`${method.type}-${index}`}
                style={[styles.methodCard, selected && styles.methodCardActive]}
                onPress={() => setSelectedMethod(method)}
              >
                <Text style={styles.methodText}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={[styles.card, shadows.card]}>
          <Text style={styles.sectionTitle}>Upload payment screenshot</Text>
          <TouchableOpacity style={styles.imagePicker} onPress={handlePickScreenshot}>
            {screenshot?.uri ? (
              <Image source={{ uri: screenshot.uri }} style={styles.screenshotPreview} />
            ) : (
              <Text style={styles.imageHint}>Tap to upload a screenshot</Text>
            )}
          </TouchableOpacity>
        </View>

        <Button
          title="Submit payment confirmation"
          onPress={handlePaymentComplete}
          loading={loading}
          buttonStyle={styles.confirmBtn}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.lg },
  title: { ...typography.h2, marginBottom: spacing.sm },
  description: { color: colors.textSecondary, marginBottom: spacing.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md },
  label: { color: colors.textMuted, fontSize: 12, marginTop: spacing.sm },
  value: { color: colors.text, fontWeight: "700", marginTop: 4, fontSize: 16 },
  amount: { color: colors.primary, fontSize: 20 },
  webviewWrap: { height: 360, marginBottom: spacing.lg, borderRadius: radius.lg, overflow: "hidden" },
  webview: { flex: 1 },
  sectionTitle: { ...typography.h3, marginBottom: spacing.sm },
  methodCard: { borderWidth: 1, borderColor: colors.border, padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.sm },
  methodCardActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  methodText: { color: colors.text, fontWeight: "700" },
  emptyText: { color: colors.textSecondary },
  imagePicker: { height: 180, borderRadius: radius.md, borderWidth: 1, borderStyle: "dashed", borderColor: colors.border, alignItems: "center", justifyContent: "center", marginTop: spacing.sm, backgroundColor: colors.surface },
  screenshotPreview: { width: "100%", height: "100%", borderRadius: radius.md },
  imageHint: { color: colors.textMuted, fontWeight: "700" },
  confirmBtn: { marginBottom: spacing.md },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: spacing.lg },
  message: { color: colors.textMuted, textAlign: "center" },
});
