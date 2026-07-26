import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { APP_NAME_PARTS } from "../../config/branding";
import { colors } from "../../theme";

export function AppLogo({ size = "md" }) {
  const large = size === "lg";
  return (
    <View style={styles.wrap}>
      <View style={[styles.iconBox, large && styles.iconBoxLg]}>
        <Ionicons name="home" size={large ? 32 : 28} color="#fff" />
      </View>
      <View style={styles.textRow}>
        <Text style={[styles.primary, large && styles.primaryLg]}>{APP_NAME_PARTS.primary}</Text>
        <Text style={[styles.accent, large && styles.accentLg]}>{APP_NAME_PARTS.accent}</Text>
        <View style={[styles.dot, large && styles.dotLg]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center" },
  iconBox: {
    width: 64,
    height: 64,
    backgroundColor: colors.primary,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  iconBoxLg: { width: 72, height: 72, borderRadius: 18 },
  textRow: { flexDirection: "row", alignItems: "flex-end" },
  primary: { fontSize: 30, fontWeight: "900", color: colors.text, letterSpacing: -0.5 },
  primaryLg: { fontSize: 34 },
  accent: { fontSize: 30, fontWeight: "900", color: colors.primary, letterSpacing: -0.5 },
  accentLg: { fontSize: 34 },
  dot: {
    width: 8,
    height: 8,
    backgroundColor: colors.accent,
    borderRadius: 4,
    marginBottom: 4,
    marginLeft: 2,
  },
  dotLg: { width: 9, height: 9, marginBottom: 5 },
});
