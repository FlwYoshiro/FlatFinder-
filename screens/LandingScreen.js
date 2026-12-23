import { View, Text, StyleSheet, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { AppLogo } from "../components/ui/AppLogo";
import { Button } from "../components/Button";
import { APP_TAGLINE } from "../config/branding";
import { colors, spacing, radius, typography } from "../theme";

const POINTS = [
  { icon: "search-outline", title: "Search Nepal", body: "Fuzzy location search across districts, with budget, beds, and facilities." },
  { icon: "shield-checkmark-outline", title: "Verified booking", body: "Every booking and advance payment is reviewed before confirmation." },
  { icon: "card-outline", title: "Clear payment", body: "See your date-based stay total, 25% advance, and remaining balance before you pay." },
];

export default function LandingScreen({ navigation }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} style={styles.hero}>
        <AppLogo light />
        <View style={styles.heroEyebrow}>
          <Text style={styles.heroEyebrowText}>Your next home starts here</Text>
        </View>
        <Text style={styles.heroTitle}>Find a place that feels right.</Text>
        <Text style={styles.heroSub}>Explore real properties, save your favorites, and book with clear payment steps.</Text>
        <View style={styles.heroActions}>
          <Button
            title="Explore homes"
            onPress={() => navigation.navigate("Main")}
            buttonStyle={styles.primaryHeroButton}
            textStyle={styles.primaryHeroText}
          />
        </View>
      </LinearGradient>
      <View style={styles.body}>
        <Text style={styles.sectionKicker}>A simpler way to rent</Text>
        <Text style={styles.sectionTitle}>Built for confident decisions.</Text>
        {POINTS.map((p) => (
          <View key={p.title} style={styles.point}>
            <View style={styles.icon}>
              <Ionicons name={p.icon} size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.pointTitle}>{p.title}</Text>
              <Text style={styles.pointBody}>{p.body}</Text>
            </View>
          </View>
        ))}
        <Button title="Log in" onPress={() => navigation.navigate("Login")} />
        <Button title="Create an account" variant="outline" onPress={() => navigation.navigate("Signup")} />
        <Button title="Admin sign in" variant="outline" onPress={() => navigation.navigate("AdminLogin")} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 40 },
  hero: {
    paddingTop: 64,
    paddingHorizontal: spacing.lg,
    paddingBottom: 44,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  heroEyebrow: {
    alignSelf: "center",
    marginTop: 28,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  heroEyebrowText: { color: "#fff", fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1 },
  heroTitle: { ...typography.hero, color: "#fff", marginTop: 18, textAlign: "center", fontSize: 34 },
  heroSub: { color: "rgba(255,255,255,0.88)", marginTop: 10, fontSize: 16, lineHeight: 24, textAlign: "center" },
  heroActions: { gap: 4, marginTop: 20 },
  primaryHeroButton: { backgroundColor: "#fff" },
  primaryHeroText: { color: colors.primary },
  heroOutlineButton: { borderColor: "rgba(255,255,255,0.55)", backgroundColor: "transparent" },
  heroOutlineText: { color: "#fff" },
  body: { padding: spacing.lg, gap: 12 },
  sectionKicker: { color: colors.accent, fontSize: 11, fontWeight: "800", letterSpacing: 1.5, textTransform: "uppercase", textAlign: "center" },
  sectionTitle: { ...typography.h1, color: colors.text, textAlign: "center", marginBottom: 8 },
  point: { flexDirection: "row", gap: 12, marginBottom: 8 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  pointTitle: { fontWeight: "700", color: colors.text, fontSize: 16 },
  pointBody: { color: colors.textSecondary, marginTop: 2, lineHeight: 20 },
});
