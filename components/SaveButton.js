import { TouchableOpacity, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function FavouriteButton({ isSaved, onPress, style }) {
  const size = Platform.OS === "web" ? 24 : 16;

  return (
    <TouchableOpacity onPress={onPress} style={style}>
      <Ionicons
        name={isSaved ? "heart" : "heart-outline"}
        size={size}
        color={isSaved ? "#000" : "#a1a1aa"}
      />
    </TouchableOpacity>
  );
}
