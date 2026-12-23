import { BlurView } from "expo-blur";
import { StyleSheet, View, useColorScheme } from "react-native";
import { colors, radius, shadows } from "../../theme";

export function GlassCard({ children, style, contentStyle, intensity = 34 }) {
  const dark = useColorScheme() === "dark";
  return (
    <View style={[styles.shell, shadows.card, style]}>
      <BlurView
        intensity={intensity}
        tint={dark ? "dark" : "light"}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, dark ? styles.darkTint : styles.lightTint]}
      />
      <View style={[styles.content, contentStyle]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    overflow: "hidden",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.56)",
    backgroundColor: colors.surface,
  },
  lightTint: { backgroundColor: "rgba(255,255,255,0.68)" },
  darkTint: { backgroundColor: "rgba(15,24,38,0.7)" },
  content: { flex: 1, padding: 18 },
});
