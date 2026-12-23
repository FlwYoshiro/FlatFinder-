import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography, shadows } from "../../theme";

export function StatCard({ label, value, icon, accent = false, onPress }) {
  const content = (
    <View style={[styles.stat, accent && styles.statAccent, shadows.card]}>
      <View style={styles.statTop}>
        <View style={[styles.statIcon, accent && styles.statIconAccent]}>
          <Ionicons name={icon || "analytics-outline"} size={20} color={accent ? "#fff" : colors.primary} />
        </View>
        <Ionicons name="arrow-up-right" size={16} color={colors.textMuted} />
      </View>
      <Text style={styles.statValue}>{value ?? 0}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
  return onPress ? (
    <TouchableOpacity activeOpacity={0.85} style={styles.statWrap} onPress={onPress}>{content}</TouchableOpacity>
  ) : <View style={styles.statWrap}>{content}</View>;
}

export function EmptyState({ icon = "cube-outline", title, subtitle, actionLabel, onAction }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={34} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptyText}>{subtitle}</Text> : null}
      {actionLabel ? (
        <TouchableOpacity style={styles.emptyAction} onPress={onAction}>
          <Text style={styles.emptyActionText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function LoadingSkeleton({ rows = 3 }) {
  return (
    <View style={{ gap: 10 }}>
      {Array.from({ length: rows }).map((_, index) => (
        <View key={index} style={[styles.skeleton, index === 0 && { width: "88%" }]}>
          <View style={styles.skeletonIcon} />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={[styles.skeletonLine, { width: "58%" }]} />
            <View style={[styles.skeletonLine, { width: "82%" }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function SectionHeader({ title, subtitle, actionLabel, onAction }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {actionLabel ? (
        <TouchableOpacity onPress={onAction}>
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  statWrap: { width: "48%", minWidth: 150 },
  stat: { minHeight: 148, backgroundColor: colors.surface, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, padding: 16 },
  statAccent: { backgroundColor: colors.primary, borderColor: colors.primary },
  statTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  statIcon: { width: 38, height: 38, borderRadius: radius.sm, backgroundColor: colors.primaryMuted, alignItems: "center", justifyContent: "center" },
  statIconAccent: { backgroundColor: "rgba(255,255,255,0.14)" },
  statValue: { ...typography.h1, color: colors.text, marginTop: 18 },
  statLabel: { color: colors.textSecondary, fontSize: 12, marginTop: 4, fontWeight: "700" },
  empty: { alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingVertical: 44, paddingHorizontal: spacing.lg },
  emptyIcon: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.primaryMuted, alignItems: "center", justifyContent: "center" },
  emptyTitle: { ...typography.h3, color: colors.text, marginTop: 14 },
  emptyText: { color: colors.textSecondary, textAlign: "center", lineHeight: 20, marginTop: 6, maxWidth: 360 },
  emptyAction: { marginTop: 16, borderWidth: 1, borderColor: colors.primary, borderRadius: radius.sm, paddingHorizontal: 16, paddingVertical: 10 },
  emptyActionText: { color: colors.primary, fontWeight: "800" },
  skeleton: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: 14, gap: 12 },
  skeletonIcon: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.primaryMuted },
  skeletonLine: { height: 9, borderRadius: 4, backgroundColor: colors.border },
  sectionHeader: { flexDirection: "row", alignItems: "flex-end", marginBottom: 12 },
  sectionTitle: { ...typography.h2, color: colors.text },
  sectionSubtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
  sectionAction: { color: colors.primary, fontWeight: "800", fontSize: 12 },
});
