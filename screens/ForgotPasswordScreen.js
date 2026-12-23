import { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../config/firebase";
import { Input } from "../components/Input";
import { Button } from "../components/Button";
import { AppLogo } from "../components/ui/AppLogo";
import { getErrorMessage } from "../config/authErrors";
import { colors, spacing, radius, typography } from "../theme";

export default function ForgotPasswordScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSend = async () => {
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setSent(true);
    } catch (err) {
      setError(getErrorMessage(err.code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <AppLogo />
      <Text style={styles.title}>Reset password</Text>
      <Text style={styles.sub}>
        Firebase emails a reset link. Passwords stay hashed on Firebase Auth and are never stored in the app.
      </Text>
      {sent ? (
        <View style={styles.card}>
          <Text style={styles.sent}>Check {email.trim()} for the reset link, then sign in with the new password.</Text>
          <Button title="Back to login" onPress={() => navigation.navigate("Login")} />
        </View>
      ) : (
        <View style={styles.card}>
          <Input
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            error={error}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Button title="Send reset link" onPress={handleSend} loading={loading} />
        </View>
      )}
      <TouchableOpacity onPress={() => navigation.navigate("Login")}>
        <Text style={styles.link}>Return to login</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
    paddingTop: 72,
  },
  title: { ...typography.h1, color: colors.text, textAlign: "center", marginTop: 16 },
  sub: { color: colors.textSecondary, textAlign: "center", marginTop: 8, marginBottom: 20, lineHeight: 20 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sent: { color: colors.text, lineHeight: 22, marginBottom: 8 },
  link: { color: colors.primary, textAlign: "center", marginTop: 20, fontWeight: "700" },
});
