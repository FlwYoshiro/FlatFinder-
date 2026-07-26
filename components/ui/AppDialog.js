import { useEffect, useState } from "react";
import { View, Text, Modal, TouchableOpacity, StyleSheet, Platform } from "react-native";
import { colors, radius, spacing, typography } from "../../theme";
import { setDialogHandler, clearDialogHandler } from "../../helpers/dialogService";

export function AppDialog() {
  const [dialog, setDialog] = useState(null);
  const [resolveFn, setResolveFn] = useState(null);

  useEffect(() => {
    setDialogHandler(({ title, message, buttons = [] }) => {
      return new Promise((resolve) => {
        setDialog({ title, message, buttons });
        setResolveFn(() => resolve);
      });
    });
    return () => {
      clearDialogHandler();
    };
  }, []);

  const handleClose = (button) => {
    if (button?.onPress) {
      try {
        button.onPress();
      } catch (error) {
        console.warn("AppDialog button onPress error", error);
      }
    }
    if (resolveFn) {
      resolveFn(button?.style === "destructive" || button?.style === "default");
    }
    setDialog(null);
    setResolveFn(null);
  };

  if (!dialog) return null;

  const { title, message, buttons = [] } = dialog;
  const safeButtons = buttons.length ? buttons : [{ text: "OK", style: "default" }];

  return (
    <Modal transparent animationType="fade" visible>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            {safeButtons.map((button, index) => (
              <TouchableOpacity
                key={`${button.text}-${index}`}
                style={[styles.button, button.style === "destructive" ? styles.destructive : styles.primary]}
                onPress={() => handleClose(button)}
              >
                <Text style={[styles.buttonText, button.style === "destructive" ? styles.destructiveText : styles.primaryText]}> 
                  {button.text}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  container: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 20,
  },
  title: { ...typography.h3, marginBottom: spacing.sm, color: colors.text },
  message: { color: colors.textSecondary, fontSize: 14, marginBottom: spacing.lg },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" },
  button: { minWidth: 90, paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.full, alignItems: "center" },
  primary: { backgroundColor: colors.primary },
  destructive: { backgroundColor: colors.danger },
  buttonText: { fontWeight: "700" },
  primaryText: { color: "#fff" },
  destructiveText: { color: "#fff" },
});
