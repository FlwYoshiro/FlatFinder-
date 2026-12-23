import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "../config/firebase";
import { GradientHeader } from "../components/ui/GradientHeader";
import { subscribeToAllUsers, updateUserRole } from "../services/firestoreService";
import { hasAdminAccess } from "../services/adminAccessService";
import { showAlert } from "../helpers/showAlert";
import { colors, radius, spacing } from "../theme";

export default function AdminUsersScreen({ navigation }) {
  const [authorized, setAuthorized] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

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
    return subscribeToAllUsers(
      (items) => {
        setUsers(items);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        showAlert("Users unavailable", error.message || "Could not load user accounts.");
      }
    );
  }, [authorized]);

  const visibleUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;
    return users.filter((user) =>
      [user.displayName, user.email, user.role]
        .some((value) => String(value || "").toLowerCase().includes(term))
    );
  }, [search, users]);

  const changeRole = async (user) => {
    if (user.uid === auth.currentUser?.uid) return;
    const role = user.role === "admin" ? "user" : "admin";
    try {
      await updateUserRole(user.uid, role);
    } catch (error) {
      showAlert("Role update failed", error.message || "Could not update this account.");
    }
  };

  if (authorized === null || (authorized && loading)) {
    return <View style={styles.centered}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }

  if (!authorized) {
    return (
      <View style={styles.screen}>
        <GradientHeader title="Admin access required" onBack={() => navigation.goBack()} />
        <Text style={styles.empty}>Only administrators can manage user accounts.</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <GradientHeader
        title="User management"
        subtitle={`${users.length} accounts`}
        onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate("AdminDashboard")}
      />
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search name, email or role"
        placeholderTextColor={colors.textMuted}
        style={styles.search}
        accessibilityLabel="Search user accounts"
      />
      <FlatList
        data={visibleUsers}
        keyExtractor={(user) => user.uid}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>No matching accounts.</Text>}
        renderItem={({ item }) => {
          const isCurrentAdmin = item.uid === auth.currentUser?.uid;
          return (
            <View style={styles.userRow}>
              <View style={styles.avatar}>
                <Ionicons name="person-outline" size={18} color={colors.primary} />
              </View>
              <View style={styles.userDetails}>
                <Text style={styles.name}>{item.displayName || item.email || "Unnamed account"}</Text>
                <Text style={styles.email}>{item.email || item.uid}</Text>
                <Text style={styles.role}>
                  {item.role === "admin" || isCurrentAdmin ? "Administrator" : "User"}
                </Text>
              </View>
              {isCurrentAdmin ? (
                <Text style={styles.youTag}>You</Text>
              ) : (
                <TouchableOpacity
                  style={[styles.roleButton, item.role === "admin" && styles.removeButton]}
                  onPress={() => changeRole(item)}
                  accessibilityRole="button"
                  accessibilityLabel={item.role === "admin" ? "Remove admin access" : "Grant admin access"}
                >
                  <Text style={styles.roleButtonText}>
                    {item.role === "admin" ? "Remove admin" : "Make admin"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  search: {
    margin: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, flexGrow: 1 },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryMuted,
  },
  userDetails: { flex: 1 },
  name: { color: colors.text, fontWeight: "800" },
  email: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  role: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
  roleButton: { backgroundColor: colors.primary, borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 9 },
  removeButton: { backgroundColor: colors.warning },
  roleButtonText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  youTag: { color: colors.primary, fontSize: 12, fontWeight: "800" },
  empty: { color: colors.textSecondary, textAlign: "center", margin: spacing.lg },
});
