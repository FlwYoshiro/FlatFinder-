import {
  View,
  Text,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
} from "react-native";
import { useState } from "react";
import { Input } from "../components/Input";
import { Button } from "../components/Button";
import { registerUser } from "../services/authService";
import { getErrorMessage } from "../config/authErrors";
import { showAlert } from "../helpers/showAlert";
import { AppLogo } from "../components/ui/AppLogo";

export default function SignupScreen({ navigation }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const newErrors = {};
    if (!form.name) newErrors.name = "Name is required";
    if (!form.email) newErrors.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(form.email))
      newErrors.email = "Invalid email";
    if (!form.password) newErrors.password = "Password is required";
    else if (form.password.length < 6) newErrors.password = "Min 6 characters";
    if (!form.confirmPassword)
      newErrors.confirmPassword = "Please confirm password";
    else if (form.password !== form.confirmPassword)
      newErrors.confirmPassword = "Passwords do not match";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSignup = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await registerUser(form.email, form.password, form.name);
    } catch (error) {
      showAlert("Signup Failed", getErrorMessage(error.code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={false}
        bounces={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <AppLogo />

          <Text style={styles.pageTitle}>Create account</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <Input
            label="Full Name"
            placeholder="Jane Doe"
            value={form.name}
            onChangeText={(v) => setForm({ ...form, name: v })}
            error={errors.name}
            autoCapitalize="words"
          />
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
          <Input
            label="Confirm Password"
            placeholder="••••••••"
            value={form.confirmPassword}
            onChangeText={(v) => setForm({ ...form, confirmPassword: v })}
            error={errors.confirmPassword}
            secureTextEntry
          />

          <Button
            title="Create Account"
            onPress={handleSignup}
            loading={loading}
          />
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity onPress={() => navigation.navigate("Login")}>
            <Text style={styles.footerLink}>Log In</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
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
    backgroundColor: "#000000",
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
    color: "#000000",
    letterSpacing: -0.5,
  },
  logoTextSync: {
    fontSize: 30,
    fontWeight: "900",
    color: "#6366f1",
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
  pageTitle: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#0f172a",
    letterSpacing: -0.5,
  },
  form: {
    rowGap: 16,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 32,
  },
  footerText: {
    color: "#64748b",
    fontSize: 14,
  },
  footerLink: {
    color: "#4f46e5",
    fontSize: 14,
    fontWeight: "600",
  },
});
