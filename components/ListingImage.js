import { useState } from "react";
import { View, Image, StyleSheet, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { resolveListingImageUri } from "../helpers/listingDisplay";
import { colors } from "../theme";

/**
 * Listing photo with loading state and type-based fallback.
 */
export function ListingImage({ listing, style, resizeMode = "cover" }) {
  const uri = resolveListingImageUri(listing);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const showPlaceholder = !uri || failed;

  return (
    <View style={[styles.wrap, style]}>
      {!showPlaceholder ? (
        <Image
          source={{ uri }}
          style={[StyleSheet.absoluteFill, styles.img]}
          resizeMode={resizeMode}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onError={() => {
            setFailed(true);
            setLoading(false);
          }}
        />
      ) : (
        <View style={styles.fallback}>
          <Ionicons name="home-outline" size={32} color={colors.textMuted} />
        </View>
      )}
      {loading && uri && !failed && (
        <View style={styles.loader}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: "hidden", backgroundColor: colors.border },
  img: { width: "100%", height: "100%" },
  loader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.6)",
  },
  fallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
});
