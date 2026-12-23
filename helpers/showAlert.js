import { Alert, Platform } from "react-native";

export const showAlert = (title, message, buttons) => {
  if (Platform.OS === "web") {
    const confirmed = buttons?.some((b) => b.style === "destructive" || b.style === "default")
      ? window.confirm(`${title}\n${message}`)
      : (window.alert(`${title}\n${message}`), true);
    if (confirmed) {
      const confirmBtn = buttons?.find((b) => b.style === "destructive" || (b.style !== "cancel" && b.onPress));
      confirmBtn?.onPress?.();
    }
  } else {
    Alert.alert(title, message, buttons);
  }
};