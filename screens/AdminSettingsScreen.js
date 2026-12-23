import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Switch, Text, View } from "react-native";
import { auth } from "../config/firebase";
import { GradientHeader } from "../components/ui/GradientHeader";
import { hasAdminAccess } from "../services/adminAccessService";
import {
  subscribeToPlatformSettings,
  updatePlatformSettings,
} from "../services/platformSettingsService";
import { showAlert } from "../helpers/showAlert";
import { colors, radius, spacing } from "../theme";

export default function AdminSettingsScreen({ navigation }) {
  const [authorized, setAuthorized] = useState(null);
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(null);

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
    return subscribeToPlatformSettings(
      setSettings,
      (error) => {
        setLoadError(error);
        showAlert("Settings unavailable", error.message || "Could not load platform settings.");
      }
    );
  }, [authorized]);

  const toggleListingSubmissions = async (enabled) => {
    setSaving(true);
    try {
      await updatePlatformSettings({ listingSubmissionsEnabled: enabled });
      setSettings((current) => ({ ...current, listingSubmissionsEnabled: enabled }));
    } catch (error) {
      showAlert("Settings update failed", error.message || "Could not update platform settings.");
    } finally {
      setSaving(false);
    }
  };

  if (authorized === null || (authorized && !settings && !loadError)) {
    return <View style={styles.centered}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }

  if (!authorized) {
    return (
      <View style={styles.screen}>
        <GradientHeader title="Admin access required" onBack={() => navigation.goBack()} />
        <Text style={styles.description}>Only administrators can change platform settings.</Text>
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={styles.screen}>
        <GradientHeader title="Platform settings" onBack={() => navigation.goBack()} />
        <Text style={styles.description}>Platform settings could not be loaded. Return to the admin dashboard and try again.</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <GradientHeader
        title="Platform settings"
        subtitle="Control marketplace availability"
        onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate("AdminDashboard")}
      />
      <View style={styles.settingRow}>
        <View style={styles.settingText}>
          <Text style={styles.title}>Allow listing submissions</Text>
          <Text style={styles.settingDescription}>
            {settings.listingSubmissionsEnabled
              ? "Signed-in users can submit properties for review."
              : "New property submissions are paused for all users."}
          </Text>
        </View>
        {saving ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Switch
            value={settings.listingSubmissionsEnabled}
            onValueChange={toggleListingSubmissions}
            accessibilityLabel="Allow listing submissions"
            trackColor={{ false: colors.border, true: colors.primaryMuted }}
            thumbColor={settings.listingSubmissionsEnabled ? colors.primary : colors.textMuted}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    margin: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  settingText: { flex: 1 },
  title: { color: colors.text, fontSize: 16, fontWeight: "800" },
  description: { color: colors.textSecondary, margin: spacing.lg, lineHeight: 20 },
  settingDescription: { color: colors.textSecondary, marginTop: 5, lineHeight: 20 },
});
