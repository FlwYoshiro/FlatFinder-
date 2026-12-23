import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, typography, spacing } from "../../theme";

export function GradientHeader({ title, subtitle, right, onBack }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.gradient, { paddingTop: Math.max(insets.top, 16) + 14 }]}
    >
      <View style={styles.row}>
        {onBack ? (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
        ) : null}
        <View style={[styles.textBlock, onBack && styles.textWithBack]}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gradient: {
    backgroundColor: colors.primary,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.primaryLight,
  },
  row: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  backBtn: { marginRight: 8, marginBottom: 2 },
  textBlock: { flex: 1 },
  textWithBack: { paddingRight: 4 },
  title: { ...typography.hero, color: "#fff" },
  subtitle: { color: "rgba(255,255,255,0.85)", marginTop: 4, fontSize: 15 },
});
