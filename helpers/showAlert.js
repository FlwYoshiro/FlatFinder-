import { Alert, Platform } from "react-native";
import { showDialog } from "./dialogService";

export const showAlert = async (title, message, buttons) => {
  const safeButtons = buttons && buttons.length ? buttons : [{ text: "OK", style: "default" }];

  if (Platform.OS === "web" && typeof document !== "undefined") {
    const result = await showDialog({ title, message, buttons: safeButtons });
    if (result === false && !buttons) {
      window.alert(`${title}\n${message}`);
    }
    return result;
  }

  Alert.alert(title, message, safeButtons);
  return Promise.resolve(true);
};