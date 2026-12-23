import { useEffect, useState } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl, ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { GradientHeader } from "../components/ui/GradientHeader";
import { DistrictRentSlider } from "../components/charts/DistrictRentSlider";
import { getDashboardAnalytics } from "../services/analyticsService";
import { confirmBooking, reviewPayment, subscribeToAllBookings } from "../services/bookingService";
import { subscribeToAllUsers, moderateListing, subscribeToListings } from "../services/firestoreService";
import { subscribeToReports, updateReportStatus } from "../services/inquiryService";
import { updateUserRole } from "../services/firestoreService";
import { StatCard } from "../components/ui/DashboardComponents";
import { showAlert } from "../helpers/showAlert";
import { auth } from "../config/firebase";
import { hasAdminAccess } from "../services/adminAccessService";
import { colors, spacing, radius, typography, shadows } from "../theme";

export default function AdminDashboardScreen({ navigation }) {
  const [authorized, setAuthorized] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [listingCount, setListingCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [users, setUsers] = useState([]);
  const [listings, setListings] = useState([]);
  const [reports, setReports] = useState([]);

  useEffect(() => {
    let active = true;
    hasAdminAccess(auth.currentUser)
      .then((allowed) => { if (active) setAuthorized(allowed); })
      .catch((error) => {
        if (active) {
          setAuthorized(false);
          showAlert("Admin access unavailable", error.message || "Could not verify account permissions.");
        }
      });
    return () => { active = false; };
  }, []);

  const load = async () => {
    try {
      const a = await getDashboardAnalytics();
      setAnalytics(a);
      setListingCount(a.appListingCount);
    } catch (error) {
      showAlert("Dashboard unavailable", error.message || "Could not load platform records.");
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!authorized) return undefined;
    load();
    const unsubBookings = subscribeToAllBookings(
      setBookings,
      (error) => showAlert("Bookings unavailable", error.message || "Could not load bookings.")
    );
    const unsubUsers = subscribeToAllUsers(setUsers);
    const unsubListings = subscribeToListings(setListings);
    const unsubReports = subscribeToReports(setReports);
    return () => {
      unsubBookings();
      unsubUsers();
      unsubListings();
      unsubReports();
    };
  }, [authorized]);

  const handlePaymentReview = (bookingId, decision, reason) => {
    reviewPayment(bookingId, decision, reason)
      .catch((error) => showAlert("Payment review failed", error.message || "Could not update payment status."));
  };

  const handleUserRoleChange = async (user) => {
    const nextRole = user.role === "admin" ? "user" : "admin";
    try {
      await updateUserRole(user.uid, nextRole);
    } catch (error) {
      showAlert("Update failed", error.message || "Could not update this account.");
    }
  };

  const handleReportReview = async (reportId, status) => {
    try {
      await updateReportStatus(reportId, status);
    } catch (error) {
      showAlert("Report review failed", error.message || "Could not update this report.");
    }
  };

  if (authorized === null) {
    return <View style={styles.centered}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }

  if (!authorized) {
    return (
      <View style={styles.screen}>
        <GradientHeader title="Admin access required" onBack={() => navigation.goBack()} />
        <Text style={styles.datasetLine}>Only administrators can access platform management.</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <GradientHeader
        title="Admin"
        subtitle="Platform overview and management"
        onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate("Main")}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        <View style={styles.grid}>
          <StatCard label="Active listings" value={listingCount} icon="home-outline" accent />
          <StatCard label="Registered users" value={users.length} icon="people-outline" />
          <StatCard label="Open reports" value={reports.filter((r) => r.status === "open").length} icon="flag-outline" />
          <StatCard label="Bookings" value={bookings.length} icon="calendar-outline" />
        </View>

        <TouchableOpacity
          style={styles.manageProperties}
          onPress={() => navigation.navigate("AdminProperties")}
        >
          <Ionicons name="business-outline" size={20} color="#fff" />
          <Text style={styles.managePropertiesText}>Manage all properties</Text>
          <Ionicons name="chevron-forward" size={18} color="#fff" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.manageProperties, styles.settingsButton]}
          onPress={() => navigation.navigate("AdminSettings")}
        >
          <Ionicons name="settings-outline" size={20} color="#fff" />
          <Text style={styles.managePropertiesText}>Platform settings</Text>
          <Ionicons name="chevron-forward" size={18} color="#fff" />
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>User management</Text>
        <TouchableOpacity
          style={[styles.manageProperties, styles.usersButton]}
          onPress={() => navigation.navigate("AdminUsers")}
        >
          <Ionicons name="people-outline" size={20} color="#fff" />
          <Text style={styles.managePropertiesText}>Manage all users</Text>
          <Ionicons name="chevron-forward" size={18} color="#fff" />
        </TouchableOpacity>
        {users.slice(0, 8).map((user) => (
          <View key={user.uid} style={[styles.bookingRow, shadows.card]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bookingTitle}>{user.displayName || user.email}</Text>
              <Text style={styles.bookingMeta}>
                {user.email} · {user.uid === auth.currentUser?.uid ? "admin" : user.role || "user"}
              </Text>
            </View>
            {user.uid === auth.currentUser?.uid ? (
              <Text style={styles.adminTag}>You · Admin</Text>
            ) : (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: user.role === "admin" ? colors.warning : colors.primary }]}
                accessibilityLabel={user.role === "admin" ? "Remove admin access" : "Grant admin access"}
                onPress={() => handleUserRoleChange(user)}
              >
                <Ionicons name={user.role === "admin" ? "shield-outline" : "shield-checkmark-outline"} size={16} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
        ))}

        <Text style={styles.sectionTitle}>Listing moderation</Text>
        {listings.slice(0, 8).map((listing) => (
          <View key={listing.id} style={[styles.bookingRow, shadows.card]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bookingTitle}>{listing.title}</Text>
              <Text style={styles.bookingMeta}>
                Rs.{listing.price?.toLocaleString()} · {listing.moderationStatus || "pending"}
              </Text>
            </View>
            {listing.moderationStatus !== "approved" ? (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.success }]}
                onPress={() => moderateListing(listing.id, "approved").catch((error) => showAlert("Moderation failed", error.message))}
              >
                <Ionicons name="checkmark" size={18} color="#fff" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.danger }]}
                onPress={() => moderateListing(listing.id, "rejected").catch((error) => showAlert("Moderation failed", error.message))}
              >
                <Ionicons name="close" size={18} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
        ))}

        <Text style={styles.sectionTitle}>Open reports</Text>
        {reports.filter((report) => report.status === "open").map((report) => (
          <View key={report.id} style={[styles.bookingRow, shadows.card]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bookingTitle}>{report.listingTitle || "Reported listing"}</Text>
              <Text style={styles.bookingMeta}>{report.reason}</Text>
            </View>
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.success }]}
                onPress={() => handleReportReview(report.id, "resolved")}
                accessibilityLabel="Resolve report"
              >
                <Ionicons name="checkmark" size={17} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.danger }]}
                onPress={() => handleReportReview(report.id, "dismissed")}
                accessibilityLabel="Dismiss report"
              >
                <Ionicons name="close" size={17} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Booking management</Text>
        {bookings.slice(0, 8).map((b) => (
          <View key={b.id} style={[styles.bookingRow, shadows.card]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bookingTitle}>{b.listingTitle}</Text>
              <Text style={styles.bookingMeta}>
                Rs.{Number(b.totalRentalPrice || b.totalCost || 0).toLocaleString()} · {b.status}
              </Text>
            </View>
            <View style={styles.actions}>
              {b.status === "Payment Submitted" && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: colors.accentBlue }]}
                  onPress={() => handlePaymentReview(b.id, "start")}
                  accessibilityLabel="Start payment review"
                >
                  <Ionicons name="search" size={16} color="#fff" />
                </TouchableOpacity>
              )}
              {["Payment Submitted", "Under Verification"].includes(b.status) && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: colors.danger }]}
                  onPress={() => showAlert(
                    "Reject payment",
                    "Reject this payment proof? The renter can submit a corrected proof.",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Reject",
                        style: "destructive",
                        onPress: () => handlePaymentReview(
                          b.id,
                          "reject",
                          "Payment proof was rejected. Please submit a valid proof."
                        ),
                      },
                    ]
                  )}
                  accessibilityLabel="Reject payment proof"
                >
                  <Ionicons name="close" size={17} color="#fff" />
                </TouchableOpacity>
              )}
              {["Payment Submitted", "Under Verification"].includes(b.status) && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: colors.success }]}
                  onPress={() => handlePaymentReview(b.id, "verify")}
                  accessibilityLabel="Verify payment"
                >
                  <Ionicons name="checkmark" size={17} color="#fff" />
                </TouchableOpacity>
              )}
              {b.status === "Payment Verified" && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: colors.success }]}
                  onPress={() => confirmBooking(b.id).catch((error) =>
                    showAlert("Booking confirmation failed", error.message || "Could not confirm this booking.")
                  )}
                  accessibilityLabel="Confirm booking"
                >
                  <Ionicons name="checkmark-done" size={17} color="#fff" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Dataset market (2020–2026)</Text>
        <Text style={styles.datasetLine}>
          Bundled rental records are synthetic demo data. Market estimates are disabled until verified real rental data is connected.
        </Text>
        <Text style={styles.sectionTitle}>Confirmed booking value</Text>
        <Text style={styles.datasetLine}>
          Rs.{bookings
            .filter((booking) => booking.status === "Booking Confirmed")
            .reduce((sum, booking) => sum + (Number(booking.totalRentalPrice) || 0), 0)
            .toLocaleString()} across {bookings.filter((booking) => booking.status === "Booking Confirmed").length} confirmed bookings
        </Text>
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
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 48 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: spacing.lg },
  stat: { width: "47%", backgroundColor: colors.surface, borderRadius: radius.md, padding: 14 },
  statLabel: { fontSize: 11, color: colors.textMuted, textTransform: "uppercase" },
  statValue: { fontSize: 20, fontWeight: "800", color: colors.primary, marginTop: 4 },
  sectionTitle: { ...typography.h2, marginBottom: 12, color: colors.text },
  manageProperties: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    marginBottom: spacing.lg,
  },
  managePropertiesText: { flex: 1, color: "#fff", fontSize: 14, fontWeight: "800" },
  settingsButton: { backgroundColor: colors.accentBlue },
  usersButton: { backgroundColor: colors.accent },
  adminTag: { color: colors.primary, fontSize: 11, fontWeight: "800", paddingHorizontal: 8 },
  datasetLine: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.md },
  bookingRow: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.md, padding: 12, marginBottom: 8 },
  bookingTitle: { fontWeight: "600", color: colors.text },
  bookingMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  actions: { flexDirection: "row", gap: 6 },
  actionBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  actionText: { color: "#fff", fontWeight: "700" },
});
