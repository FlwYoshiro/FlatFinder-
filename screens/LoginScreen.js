import {
  View,
  Text,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, radius } from "../theme";
import { useState } from "react";
import { Input } from "../components/Input";
import { Button } from "../components/Button";
import { loginUser } from "../services/authService";
import { getErrorMessage } from "../config/authErrors";
import { showAlert } from "../helpers/showAlert";
import { useGoogleAuth } from "../services/googleAuth";
import { AppLogo } from "../components/ui/AppLogo";
import { GlassCard } from "../components/ui/GlassCard";

export default function LoginScreen({ navigation }) {
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const { request, signInWithGoogle } = useGoogleAuth();

  const validate = () => {
    const newErrors = {};
    if (!form.email) newErrors.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(form.email))
      newErrors.email = "Invalid email";
    if (!form.password) newErrors.password = "Password is required";
    else if (form.password.length < 6) newErrors.password = "Min 6 characters";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleLogin = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await loginUser(form.email, form.password);
      // No navigation needed — onAuthStateChanged in App.js
      // will detect user is logged in and show MainTabs automatically
    } catch (error) {
      showAlert("Login Failed", getErrorMessage(error.code));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    try {
      const user = await signInWithGoogle();
      if (!user) showAlert("Cancelled", "Google sign in was cancelled.");
    } catch (error) {
      showAlert("Google Sign In Failed", error.message);
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        style={styles.topGradient}
      />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        scrollEnabled
        bounces={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <AppLogo />

          <Text style={styles.welcomeTitle}>Welcome back</Text>
          <Text style={styles.welcomeSubtitle}>Sign in to your account</Text>
        </View>

        {/* Form */}
        <GlassCard style={styles.formCard} contentStyle={styles.form}>
          <Input
            label="Email"
            placeholder="you@example.com"
            value={form.email}
            onChangeText={(v) => setForm({ ...form, email: v })}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Input
            label="Password"
            placeholder="••••••••"
            value={form.password}
            onChangeText={(v) => setForm({ ...form, password: v })}
            error={errors.password}
            secureTextEntry
          />
          <TouchableOpacity
            style={styles.forgotLink}
            onPress={() => navigation.navigate("ForgotPassword")}
          >
            <Text style={styles.footerLink}>Forgot password?</Text>
          </TouchableOpacity>

          {/* Normal signin button */}
          <Button title="Log In" onPress={handleLogin} loading={loading} />

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Google Button */}
          <Button
            title="Continue with Google"
            onPress={handleGoogleLogin}
            loading={googleLoading}
            disabled={!request && Platform.OS !== "web"}
            variant="outline"
          />
        </GlassCard>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Don't have an account? </Text>
          <TouchableOpacity onPress={() => navigation.navigate("Signup")}>
            <Text style={styles.footerLink}>Sign Up</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.adminLink} onPress={() => navigation.navigate("AdminLogin")}>
          <Text style={styles.footerLink}>Administrator sign in</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topGradient: { position: "absolute", top: 0, left: 0, right: 0, height: 220 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  header: {
    alignItems: "center",
    marginBottom: 40,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 16,
  },
  logoIconBox: {
    width: 64,
    height: 64,
    backgroundColor: colors.primary,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  logoTextRow: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  logoTextFlat: {
    fontSize: 30,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -0.5,
  },
  logoTextSync: {
    fontSize: 30,
    fontWeight: "900",
    color: colors.primary,
    letterSpacing: -0.5,
  },
  logoDot: {
    width: 8,
    height: 8,
    backgroundColor: "#6366f1",
    borderRadius: 4,
    marginBottom: 4,
    marginLeft: 2,
  },
  welcomeTitle: {
    fontSize: 30,
    fontWeight: "bold",
    color: colors.text,
    letterSpacing: -0.5,
  },
  welcomeSubtitle: {
    color: colors.textSecondary,
    marginTop: 4,
    fontSize: 16,
  },
  form: {
    rowGap: 16,
  },
  formCard: { width: "100%", maxWidth: 480, alignSelf: "center", marginTop: 16 },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 8,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    marginHorizontal: 12,
    color: colors.textMuted,
    fontSize: 14,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 32,
  },
  forgotLink: { alignSelf: "flex-end", marginTop: -8 },
  adminLink: { alignItems: "center", marginTop: 14 },
  footerText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  footerLink: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "600",
  },
});
