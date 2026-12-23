import { View, Text, TextInput, StyleSheet } from "react-native";
import { colors, radius, spacing } from "../theme";

export function Input({ label, error, ...props }) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, error ? styles.inputError : styles.inputNormal]}
        placeholderTextColor={colors.textMuted}
        {...props}
      />
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    rowGap: 6,
    marginBottom: spacing.sm,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  inputNormal: {
    borderColor: colors.border,
  },
  inputError: {
    borderColor: "#f87171",
  },
  errorText: {
    fontSize: 12,
    color: "#ef4444",
    marginTop: 2,
  },
});
