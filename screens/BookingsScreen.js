import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "../config/firebase";
import { subscribeToUserBookings } from "../services/bookingService";
import { GlassCard } from "../components/ui/GlassCard";
import { GradientHeader } from "../components/ui/GradientHeader";
import { ListingImage } from "../components/ListingImage";
import { showAlert } from "../helpers/showAlert";
import { colors, spacing } from "../theme";

const STATUS_COLORS = {
  "Awaiting Payment": colors.warning,
  "Payment Submitted": colors.accentBlue,
  "Under Verification": colors.accentBlue,
  "Payment Verified": colors.success,
  "Booking Confirmed": colors.success,
  Rejected: colors.danger,
};

function displayStatus(status) {
  if (Object.prototype.hasOwnProperty.call(STATUS_COLORS, status)) return status;
  if (status === "confirmed") return "Legacy record · not payment-verified";
  if (status === "pending") return "Legacy booking · payment status unavailable";
  if (status === "cancelled") return "Legacy booking · cancelled";
  return "Status unavailable";
}

export default function BookingsScreen({ navigation }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const uid = auth.currentUser?.uid;

  useEffect(() => {
    if (!uid) {
      setLoading(false);
      return undefined;
    }
    return subscribeToUserBookings(
      uid,
      (items) => {
        setBookings(items);
        setLoading(false);
      },
      (error) => {
        showAlert("Booking history unavailable", error.message || "Could not load your bookings.");
        setLoading(false);
      }
    );
  }, [uid]);

  return (
    <View style={styles.screen}>
      <GradientHeader
        title="Your bookings"
        subtitle={`${bookings.length} booking${bookings.length === 1 ? "" : "s"}`}
        right={
          <TouchableOpacity
            style={styles.updates}
            onPress={() => navigation.navigate("Notifications")}
            accessibilityLabel="Booking updates"
          >
            <Ionicons name="notifications-outline" size={20} color="#fff" />
          </TouchableOpacity>
        }
      />
      {loading ? (
        <ActivityIndicator style={styles.loading} color={colors.primary} />
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <GlassCard>
              <Text style={styles.emptyTitle}>
                {uid ? "Your next chapter starts here" : "Sign in to see your bookings"}
              </Text>
              <Text style={styles.emptyText}>
                {uid
                  ? "Booking requests and payment updates will appear here."
                  : "Your booking and payment history is private to your account."}
              </Text>
              <TouchableOpacity
                style={styles.discoverButton}
                onPress={() => navigation.navigate(uid ? "Home" : "Login")}
              >
                <Text style={styles.discoverText}>{uid ? "Explore homes" : "Log in"}</Text>
              </TouchableOpacity>
            </GlassCard>
          }
          renderItem={({ item }) => {
            const hasPaymentSnapshot =
              Number.isSafeInteger(item.monthlyRent) &&
              Number.isSafeInteger(item.advanceAmount) &&
              Number.isSafeInteger(item.remainingBalance);
            const status = displayStatus(item.status);
            const lastProof = item.paymentProofs?.[item.paymentProofs.length - 1];
            const moveInDate = item.moveInDate || item.checkInDate || item.startDate;
            const moveOutDate = item.moveOutDate || item.checkOutDate || item.endDate;

            return (
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => navigation.navigate("BookingDetails", { bookingId: item.id })}
              >
                <GlassCard style={styles.card} contentStyle={styles.cardContent}>
                  <View style={styles.top}>
                    <ListingImage listing={item.listingSnapshot || item} style={styles.image} />
                    <View style={styles.propertyCopy}>
                      <Text style={styles.propertyTitle} numberOfLines={2}>
                        {item.listingTitle || item.listingSnapshot?.title || "Rental property"}
                      </Text>
                      <Text style={styles.location}>
                        {item.listingSnapshot?.district || item.listingSnapshot?.city || "Nepal"}
                      </Text>
                      <View style={[styles.badge, { backgroundColor: `${STATUS_COLORS[item.status] || colors.textMuted}20` }]}>
                        <Text style={[styles.badgeText, { color: STATUS_COLORS[item.status] || colors.textMuted }]}>
                          {status}
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                  </View>

                  <View style={styles.divider} />
                  <View style={styles.details}>
                    <View>
                      <Text style={styles.label}>MOVE-IN</Text>
                      <Text style={styles.value}>{moveInDate || "—"}</Text>
                    </View>
                    <View>
                      <Text style={styles.label}>MOVE-OUT</Text>
                      <Text style={styles.value}>{moveOutDate || "—"}</Text>
                    </View>
                    <View>
                      <Text style={styles.label}>BOOKED</Text>
                      <Text style={styles.value}>
                        {item.createdAt?.toDate?.().toLocaleDateString?.() || "—"}
                      </Text>
                    </View>
                  </View>
                  {hasPaymentSnapshot ? (
                    <>
                      <View style={styles.amounts}>
                        <View><Text style={styles.label}>STAY TOTAL</Text><Text style={styles.amount}>NPR {Number(item.totalRentalPrice ?? item.monthlyRent).toLocaleString()}</Text></View>
                        <View><Text style={styles.label}>ADVANCE · 25%</Text><Text style={styles.amountHighlight}>NPR {item.advanceAmount.toLocaleString()}</Text></View>
                      </View>
                      <Text style={styles.proof}>
                        Screenshot: {lastProof?.status || (item.latestPaymentProofPath ? "Submitted" : "Not submitted")}
                        {"  ·  "}Balance: NPR {item.remainingBalance.toLocaleString()}
                      </Text>
                    </>
                  ) : (
                    <Text style={styles.proof}>Legacy booking: payment amounts and verification status are unavailable.</Text>
                  )}
                  {["Awaiting Payment", "Rejected"].includes(item.status) ? (
                    <Text style={styles.action}>Continue payment <Ionicons name="arrow-forward" size={13} /></Text>
                  ) : null}
                </GlassCard>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.md, paddingBottom: 110, gap: spacing.sm, flexGrow: 1 },
  loading: { marginTop: 40 },
  updates: { width: 40, height: 40, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
  card: { marginBottom: 4 },
  cardContent: { padding: 15 },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  image: { width: 74, height: 74, borderRadius: 15, overflow: "hidden" },
  propertyCopy: { flex: 1 },
  propertyTitle: { color: colors.text, fontWeight: "800", fontSize: 15 },
  location: { color: colors.textSecondary, fontSize: 12, marginTop: 4 },
  badge: { alignSelf: "flex-start", paddingHorizontal: 9, paddingVertical: 5, borderRadius: 99, marginTop: 8 },
  badgeText: { fontSize: 10, fontWeight: "800" },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
  details: { flexDirection: "row", gap: 30 },
  label: { color: colors.textMuted, fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
  value: { color: colors.text, fontWeight: "700", fontSize: 12, marginTop: 4 },
  amounts: { flexDirection: "row", justifyContent: "space-between", marginTop: 14, gap: 10 },
  amount: { color: colors.text, fontSize: 13, fontWeight: "800", marginTop: 4 },
  amountHighlight: { color: colors.accentBlue, fontSize: 13, fontWeight: "900", marginTop: 4 },
  proof: { color: colors.textSecondary, fontSize: 11, marginTop: 14 },
  action: { color: colors.accentBlue, fontSize: 12, fontWeight: "800", marginTop: 12, textAlign: "right" },
  emptyTitle: { fontSize: 18, fontWeight: "900", color: colors.text },
  emptyText: { marginTop: 8, color: colors.textSecondary, lineHeight: 20 },
  discoverButton: { backgroundColor: colors.primary, borderRadius: 15, paddingVertical: 13, alignItems: "center", marginTop: 16 },
  discoverText: { color: colors.onPrimary, fontWeight: "800" },
});
