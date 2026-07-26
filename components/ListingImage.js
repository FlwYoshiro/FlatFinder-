import { useEffect, useState } from "react";
import { View, Image, StyleSheet, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { resolveListingImageUri } from "../helpers/listingDisplay";
import { getPropertyPlaceholderImage } from "../config/propertyImages";
import { colors } from "../theme";

/**
 * Listing photo with loading state and type-based fallback.
 */
export function ListingImage({ listing, style, resizeMode = "cover" }) {
  const [resolvedSource, setResolvedSource] = useState(() => resolveListingImageUri(listing));
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setResolvedSource(resolveListingImageUri(listing));
    setLoading(true);
    setFailed(false);
  }, [listing?.id, listing?.image, listing?.imageUrl, listing?.type, listing?.property_type]);

  const placeholderSource = getPropertyPlaceholderImage(listing?.type || listing?.property_type);
  const currentSource = failed ? placeholderSource : resolvedSource;
  const imageSource = typeof currentSource === "string" ? { uri: currentSource } : currentSource;

  return (
    <View style={[styles.wrap, style]}>
      {!failed ? (
        <Image
          source={imageSource}
          style={[StyleSheet.absoluteFill, styles.img]}
          resizeMode={resizeMode}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onError={() => {
            setFailed(true);
            setLoading(false);
            setResolvedSource(placeholderSource);
          }}
        />
      ) : (
        <Image
          source={typeof placeholderSource === "string" ? { uri: placeholderSource } : placeholderSource}
          style={[StyleSheet.absoluteFill, styles.img]}
          resizeMode={resizeMode}
        />
      )}
      {loading && !failed && (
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
