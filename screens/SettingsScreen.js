import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useNavigation } from "@react-navigation/native";
import { GradientHeader } from "../components/ui/GradientHeader";
import { logoutUser } from "../services/authService";
import { showAlert } from "../helpers/showAlert";
import { colors, spacing, radius } from "../theme";

function SettingsRow({ icon, label, onPress, danger }) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.rowLeft}>
        <Ionicons
          name={icon}
          size={22}
          color={danger ? colors.danger : colors.primary}
        />
        <Text style={[styles.rowLabel, danger && styles.rowLabelDanger]}>{label}</Text>
      </View>
      {!danger && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
    </TouchableOpacity>
  );
}

export default function SettingsScreen() {
  const navigation = useNavigation();
  const [logoutLoading, setLogoutLoading] = useState(false);

  const handleLogout = async () => {
    try {
      setLogoutLoading(true);
      await logoutUser();
    } catch {
      showAlert("Logout Failed", "An error occurred while logging out. Please try again.");
    } finally {
      setLogoutLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <GradientHeader
        title="Settings"
        subtitle="Account & preferences"
        onBack={() => navigation.goBack()}
      />

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Account</Text>
        <View style={styles.group}>
          <SettingsRow
            icon="person-outline"
            label="Edit profile"
            onPress={() => navigation.navigate("EditProfile")}
          />
          <View style={styles.separator} />
          <SettingsRow
            icon="home-outline"
            label="My listings"
            onPress={() => navigation.navigate("MyListings")}
          />
          <View style={styles.separator} />
          <SettingsRow
            icon="sparkles-outline"
            label="AI price predictor"
            onPress={() => navigation.navigate("MLInsights")}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Session</Text>
        <View style={styles.group}>
          <SettingsRow
            icon="log-out-outline"
            label={logoutLoading ? "Logging out…" : "Log out"}
            onPress={handleLogout}
            danger
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  section: { paddingHorizontal: spacing.lg, marginTop: spacing.lg },
  sectionLabel: {
    fontSize: 11,
    color: colors.textMuted,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    marginBottom: 8,
    fontWeight: "700",
  },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  rowLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowLabel: { fontSize: 16, fontWeight: "600", color: colors.text },
  rowLabelDanger: { color: colors.danger },
  separator: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: 50,
  },
});
