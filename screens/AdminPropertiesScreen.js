import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "../config/firebase";
import { GradientHeader } from "../components/ui/GradientHeader";
import {
  deleteListing,
  moderateListing,
  subscribeToAllListings,
  subscribeToAllUsers,
} from "../services/firestoreService";
import { hasAdminAccess } from "../services/adminAccessService";
import { showAlert } from "../helpers/showAlert";
import { colors, radius, spacing } from "../theme";

const STATUS_FILTERS = ["all", "pending", "approved", "rejected"];

export default function AdminPropertiesScreen({ navigation }) {
  const [authorized, setAuthorized] = useState(null);
  const [listings, setListings] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [ownerPickerOpen, setOwnerPickerOpen] = useState(false);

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

  useEffect(() => {
    if (!authorized) return undefined;
    const unsubscribeListings = subscribeToAllListings(
      (items) => {
        setListings(items);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        showAlert("Properties unavailable", error.message || "Could not load property records.");
      }
    );
    const unsubscribeUsers = subscribeToAllUsers(setUsers);
    return () => {
      unsubscribeListings();
      unsubscribeUsers();
    };
  }, [authorized]);

  const visibleListings = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return listings.filter((listing) => {
      const status = listing.moderationStatus || "approved";
      if (statusFilter !== "all" && status !== statusFilter) return false;
      if (!normalizedSearch) return true;
      return [
        listing.title,
        listing.district,
        listing.city,
        listing.address,
        listing.postedBy,
      ].some((value) => String(value || "").toLowerCase().includes(normalizedSearch));
    });
  }, [listings, search, statusFilter]);

  const ownerChoices = useMemo(() => {
    const currentUser = auth.currentUser;
    const currentChoice = currentUser
      ? {
          uid: currentUser.uid,
          displayName: currentUser.displayName || "Admin account",
          email: currentUser.email,
          role: "admin",
        }
      : null;
    return [
      ...(currentChoice ? [currentChoice] : []),
      ...users.filter((user) => user.uid !== currentUser?.uid),
    ];
  }, [users]);

  const handleModeration = async (listingId, status) => {
    try {
      await moderateListing(listingId, status);
    } catch (error) {
      showAlert("Moderation failed", error.message || "Could not update this listing.");
    }
  };

  const handleDelete = (listing) => {
    showAlert(
      "Delete property",
      `Permanently remove "${listing.title}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteListing(listing.id);
            } catch (error) {
              showAlert("Delete failed", error.message || "Could not delete this listing.");
            }
          },
        },
      ]
    );
  };

  if (authorized === null || (authorized && loading)) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!authorized) {
    return (
      <View style={styles.screen}>
        <GradientHeader title="Admin access required" onBack={() => navigation.goBack()} />
        <Text style={styles.accessDenied}>Only administrators can manage all properties.</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <GradientHeader
        title="All properties"
        subtitle={`${listings.length} listings · admin management`}
        onBack={() => navigation.goBack()}
        right={
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setOwnerPickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Add property for an owner"
          >
            <Ionicons name="add" size={23} color={colors.primary} />
          </TouchableOpacity>
        }
      />
      <View style={styles.filters}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search title, location or owner"
          placeholderTextColor={colors.textMuted}
          style={styles.search}
          accessibilityLabel="Search all properties"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statusRow}>
          {STATUS_FILTERS.map((status) => (
            <TouchableOpacity
              key={status}
              onPress={() => setStatusFilter(status)}
              style={[styles.statusChip, statusFilter === status && styles.statusChipSelected]}
            >
              <Text style={[styles.statusText, statusFilter === status && styles.statusTextSelected]}>
                {status === "all" ? "All" : status}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={visibleListings}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {listings.length ? "No properties match this filter." : "No property listings found."}
          </Text>
        }
        renderItem={({ item }) => {
          const owner = users.find((user) => user.uid === item.postedBy);
          const status = item.moderationStatus || "approved";
          return (
            <View style={styles.card}>
              <View style={styles.cardHeading}>
                <View style={styles.cardText}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{item.title || "Untitled property"}</Text>
                  <Text style={styles.cardDetail} numberOfLines={1}>
                    {item.type || "Property"} · {item.district || item.city || "Location not set"}
                  </Text>
                </View>
                <Text style={[styles.statusBadge, styles[`status_${status}`]]}>{status}</Text>
              </View>
              <Text style={styles.ownerLine}>
                Posted by {owner?.displayName || owner?.email || item.postedBy || "Unknown owner"}
              </Text>
              <Text style={styles.rentLine}>Rs. {Number(item.price || 0).toLocaleString()} / month</Text>
              <View style={styles.actions}>
                <TouchableOpacity
                  style={[styles.actionButton, styles.approveButton]}
                  onPress={() => handleModeration(item.id, "approved")}
                  accessibilityLabel={`Approve ${item.title}`}
                >
                  <Ionicons name="checkmark" size={18} color="#fff" />
                  <Text style={styles.actionLabel}>Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => navigation.navigate("EditListing", { listing: item.toJSON() })}
                  accessibilityLabel={`Edit ${item.title}`}
                >
                  <Ionicons name="create-outline" size={18} color={colors.primary} />
                  <Text style={styles.editLabel}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.rejectButton]}
                  onPress={() => handleModeration(item.id, "rejected")}
                  accessibilityLabel={`Reject ${item.title}`}
                >
                  <Ionicons name="close" size={18} color={colors.danger} />
                  <Text style={styles.rejectLabel}>Reject</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => handleDelete(item)}
                  accessibilityLabel={`Delete ${item.title}`}
                >
                  <Ionicons name="trash-outline" size={19} color={colors.danger} />
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      <Modal
        visible={ownerPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setOwnerPickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Add a property</Text>
                <Text style={styles.modalSubtitle}>Choose who the listing belongs to</Text>
              </View>
              <TouchableOpacity onPress={() => setOwnerPickerOpen(false)} accessibilityLabel="Close owner picker">
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={ownerChoices}
              keyExtractor={(item) => item.uid}
              ListEmptyComponent={<Text style={styles.empty}>No accounts found.</Text>}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.ownerChoice}
                  onPress={() => {
                    setOwnerPickerOpen(false);
                    navigation.navigate("AddItem", { adminMode: true, listingOwner: item.toJSON() });
                  }}
                >
                  <View style={styles.ownerIcon}>
                    <Ionicons name="person-outline" size={18} color={colors.primary} />
                  </View>
                  <View style={styles.cardText}>
                    <Text style={styles.ownerName}>{item.displayName || item.email || "Property owner"}</Text>
                    <Text style={styles.cardDetail}>{item.email} · {item.role}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  accessDenied: { color: colors.textSecondary, margin: spacing.lg, textAlign: "center" },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  filters: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  search: {
    height: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  statusRow: { gap: 8, paddingVertical: spacing.md },
  statusChip: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.surface,
  },
  statusChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  statusText: { color: colors.textSecondary, fontSize: 12, fontWeight: "700", textTransform: "capitalize" },
  statusTextSelected: { color: colors.onPrimary },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, flexGrow: 1 },
  empty: { color: colors.textMuted, textAlign: "center", padding: spacing.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cardHeading: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: "800", color: colors.text },
  cardDetail: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  statusBadge: { overflow: "hidden", borderRadius: radius.full, paddingHorizontal: 9, paddingVertical: 5, fontSize: 10, fontWeight: "800", textTransform: "capitalize" },
  status_pending: { color: colors.warning, backgroundColor: colors.primaryMuted },
  status_approved: { color: colors.success, backgroundColor: colors.primaryMuted },
  status_rejected: { color: colors.danger, backgroundColor: colors.primaryMuted },
  ownerLine: { color: colors.textMuted, fontSize: 11, marginTop: 9 },
  rentLine: { color: colors.primary, fontSize: 14, fontWeight: "800", marginTop: 5 },
  actions: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.md },
  actionButton: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 9,
    borderRadius: radius.md,
    backgroundColor: colors.primaryMuted,
  },
  approveButton: { backgroundColor: colors.success },
  rejectButton: { backgroundColor: colors.surface },
  actionLabel: { color: "#fff", fontSize: 11, fontWeight: "700" },
  editLabel: { color: colors.primary, fontSize: 11, fontWeight: "700" },
  rejectLabel: { color: colors.danger, fontSize: 11, fontWeight: "700" },
  deleteButton: { width: 36, height: 36, alignItems: "center", justifyContent: "center", marginLeft: "auto" },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: colors.overlay },
  modal: {
    maxHeight: "78%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
  },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md },
  modalTitle: { color: colors.text, fontSize: 20, fontWeight: "800" },
  modalSubtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
  ownerChoice: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  ownerIcon: { width: 38, height: 38, borderRadius: radius.full, alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryMuted },
  ownerName: { color: colors.text, fontWeight: "700", fontSize: 14 },
});
