import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Input } from "../components/Input";
import { Button } from "../components/Button";
import { AppLogo } from "../components/ui/AppLogo";
import { GlassCard } from "../components/ui/GlassCard";
import { loginAdmin } from "../services/authService";
import { showAlert } from "../helpers/showAlert";
import { colors } from "../theme";

export default function AdminLoginScreen({ navigation }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await loginAdmin(username, password);
    } catch (error) {
      showAlert("Admin login failed", error.message || "Could not verify administrator credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} style={styles.topGradient} />
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <AppLogo />
          <Text style={styles.title}>Admin sign in</Text>
          <Text style={styles.subtitle}>Sign in to the separate platform management panel.</Text>
          <Text style={styles.setupNote}>
            Local demo: create the Firebase account admin@flatfinder.local with password admin123 and grant it the operator claim.
          </Text>
        </View>
        <GlassCard style={styles.card} contentStyle={styles.form}>
          <Input
            label="Admin username"
            placeholder="admin"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Input
            label="Password"
            placeholder="Enter your admin password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
          <Button title="Sign in to admin" onPress={handleLogin} loading={loading} />
        </GlassCard>
        <TouchableOpacity style={styles.backLink} onPress={() => navigation.navigate("Login")}>
          <Text style={styles.backText}>Back to regular sign in</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topGradient: { position: "absolute", top: 0, left: 0, right: 0, height: 220 },
  scrollContent: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 48 },
  header: { alignItems: "center", marginBottom: 32 },
  title: { color: colors.text, fontSize: 28, fontWeight: "800", marginTop: 16 },
  subtitle: { color: colors.textSecondary, marginTop: 6, textAlign: "center" },
  setupNote: { color: colors.textMuted, marginTop: 10, fontSize: 12, textAlign: "center", lineHeight: 18 },
  card: { width: "100%", maxWidth: 480, alignSelf: "center" },
  form: { rowGap: 12 },
  backLink: { alignItems: "center", padding: 18 },
  backText: { color: colors.primary, fontWeight: "700" },
});
