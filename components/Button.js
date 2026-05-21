import { TouchableOpacity, Text, ActivityIndicator, StyleSheet } from "react-native";
import { colors, radius } from "../theme";

export function Button({
  title,
  onPress,
  loading,
  disabled,
  variant = "primary",
  buttonStyle,
  textStyle,
}) {
  const isPrimary = variant === "primary";

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      style={[
        styles.button,
        isPrimary ? styles.primaryButton : styles.outlineButton,
        disabled || loading ? styles.disabled : styles.enabled,
        buttonStyle,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? "#fff" : colors.primary} />
      ) : (
        <Text
          style={[
            styles.text,
            isPrimary ? styles.primaryText : styles.outlineText,
            textStyle,
          ]}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    marginTop: 8,
    paddingVertical: 16,
    alignItems: "center",
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.full,
  },
  outlineButton: {
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  disabled: {
    opacity: 0.6,
  },
  enabled: {
    opacity: 1,
  },
  text: {
    fontSize: 16,
    fontWeight: "bold",
    letterSpacing: 0.5,
  },
  primaryText: {
    color: "#ffffff",
  },
  outlineText: {
    color: "#000000",
  },
});
