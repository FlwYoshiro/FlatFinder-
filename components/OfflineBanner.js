import { View, Text, StyleSheet } from "react-native";

export function OfflineBanner() {
  return (
    <View style={styles.banner}>
      <Text style={styles.text}>No internet — showing cached data</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: "#1a1a1a",
    paddingVertical: 8,
    alignItems: "center",
  },
  text: {
    color: "#ffffff",
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
});
