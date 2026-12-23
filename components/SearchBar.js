import { View, TextInput, TouchableOpacity, StyleSheet, useColorScheme } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { colors, radius } from "../theme";

export function SearchBar({ value, onChangeText, onFilterPress, placeholder = "Search area or property..." }) {
  const dark = useColorScheme() === "dark";
  return (
    <View style={styles.container}>
      <BlurView intensity={32} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
      <Ionicons name="search" size={20} color={colors.textMuted} />
      <TextInput
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        value={value}
        onChangeText={onChangeText}
        style={styles.input}
      />
      {onFilterPress && (
        <TouchableOpacity style={styles.filterBtn} onPress={onFilterPress}>
          <Ionicons name="options-outline" size={20} color={colors.onPrimary} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 10,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    ...{
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
  },
  input: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 12 },
  filterBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
