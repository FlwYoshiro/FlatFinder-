import { useState } from "react";
import {
  View, Text, TouchableOpacity, Modal, FlatList, StyleSheet, TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { NEPAL_DISTRICTS } from "../../config/nepalLocations";
import { colors, radius, spacing } from "../../theme";

export function DistrictPicker({ label, value, onChange, placeholder = "Select district" }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = NEPAL_DISTRICTS.filter((d) =>
    d.name.toLowerCase().includes(query.toLowerCase()) ||
    d.zone.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TouchableOpacity style={styles.trigger} onPress={() => setOpen(true)}>
        <Ionicons name="location-outline" size={18} color={colors.primary} />
        <Text style={[styles.triggerText, !value && styles.placeholder]}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" transparent>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Choose destination</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search 48 destinations..."
                value={query}
                onChangeText={setQuery}
                placeholderTextColor={colors.textMuted}
              />
            </View>
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              style={{ maxHeight: 400 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.item, value === item.name && styles.itemActive]}
                  onPress={() => {
                    onChange(item);
                    setOpen(false);
                    setQuery("");
                  }}
                >
                  <View>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemZone}>{item.zone} Province</Text>
                  </View>
                  {value === item.name && (
                    <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 11, fontWeight: "700", color: colors.textMuted, marginBottom: 6, letterSpacing: 0.5 },
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  triggerText: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.text },
  placeholder: { color: colors.textMuted, fontWeight: "400" },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingBottom: spacing.xl,
    maxHeight: "85%",
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sheetTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: spacing.lg,
    marginVertical: spacing.md,
    backgroundColor: colors.background,
    borderRadius: radius.full,
    paddingHorizontal: 14,
    gap: 8,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 15, color: colors.text },
  item: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  itemActive: { backgroundColor: colors.primaryMuted },
  itemName: { fontSize: 15, fontWeight: "600", color: colors.text },
  itemZone: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
});
