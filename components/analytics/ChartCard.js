import { View, Text, StyleSheet } from "react-native";
import { colors, radius, spacing, shadows } from "../../theme";

/**
 * Consistent card wrapper for analytics charts (fixes missing padding / titles).
 */
export function ChartCard({ title, subtitle, children, badge }) {
  return (
    <View style={[styles.card, shadows.card]}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          {title ? <Text style={styles.title}>{title}</Text> : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 4,
  },
  headerText: { flex: 1, paddingRight: 8 },
  title: { fontSize: 15, fontWeight: "800", color: colors.text },
  subtitle: { fontSize: 11, color: colors.textMuted, marginTop: 2, lineHeight: 15 },
  badge: {
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.primaryLight,
  },
  badgeText: { fontSize: 9, fontWeight: "800", color: colors.text },
  body: { alignItems: "center", paddingBottom: spacing.sm },
});
