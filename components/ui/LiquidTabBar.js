import { useEffect, useMemo, useRef } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  useColorScheme,
} from "react-native";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, colorScheme } from "../../theme";

const ICONS = {
  Home: ["home-outline", "home"],
  Maps: ["map-outline", "map"],
  Saved: ["heart-outline", "heart"],
  Bookings: ["calendar-outline", "calendar"],
  Profile: ["person-outline", "person"],
};

const TITLES = {
  Home: "Home",
  Maps: "Explore",
  Saved: "Favorites",
  Bookings: "Bookings",
  Profile: "Profile",
};

export default function LiquidTabBar({ state, descriptors, navigation }) {
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const dark = (useColorScheme() || colorScheme) === "dark";
  const wide = screenWidth >= 900;
  const selectedTab = state.routes[state.index]?.name;
  const mobileNames = useMemo(() => ["Home", "Maps", "Saved", "Bookings", "Profile"], []);
  const routes = wide
    ? state.routes
    : mobileNames.map((name) => state.routes.find((route) => route.name === name)).filter(Boolean);
  const selectedName = mobileNames.includes(selectedTab) ? selectedTab : "Profile";
  const selectedIndex = Math.max(0, mobileNames.indexOf(selectedName));
  const barWidth = Math.min(Math.max(screenWidth - 32, 0), 470);
  const segmentWidth = (barWidth - 12) / 5;
  const activePosition = useRef(new Animated.Value(selectedIndex)).current;
  const activeScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(activePosition, {
        toValue: selectedIndex,
        stiffness: 230,
        damping: 23,
        mass: 0.75,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(activeScale, { toValue: 0.94, duration: 80, useNativeDriver: true }),
        Animated.spring(activeScale, {
          toValue: 1,
          stiffness: 280,
          damping: 14,
          mass: 0.6,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [selectedIndex, activePosition, activeScale]);

  const indicatorStyle = {
    width: segmentWidth,
    transform: [
      {
        translateX: activePosition.interpolate({
          inputRange: [0, 1, 2, 3, 4],
          outputRange: [0, segmentWidth, segmentWidth * 2, segmentWidth * 3, segmentWidth * 4],
        }),
      },
      { scale: activeScale },
    ],
  };

  const renderItem = (route) => {
    const focused = wide ? selectedTab === route.name : selectedName === route.name;
    const routeFocused = selectedTab === route.name;
    const icon = ICONS[route.name] || ["ellipse-outline", "ellipse"];
    const onPress = () => {
      const event = navigation.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });
      if (!routeFocused && !event.defaultPrevented) {
        navigation.navigate(route.name);
      }
    };

    return (
      <Pressable
        key={route.key}
        accessibilityRole="button"
        accessibilityLabel={TITLES[route.name] || route.name}
        accessibilityState={{ selected: focused }}
        onPress={onPress}
        style={({ pressed }) => [
          wide ? styles.desktopLink : styles.mobileItem,
          focused && wide && styles.desktopLinkActive,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons
          name={icon[focused ? 1 : 0]}
          size={wide ? 19 : 23}
          color={focused ? "#fff" : colors.textSecondary}
        />
        {wide ? <Text style={[styles.desktopLabel, focused && styles.desktopLabelActive]}>{TITLES[route.name] || route.name}</Text> : null}
      </Pressable>
    );
  };

  if (wide) {
    return (
      <View style={styles.desktopSidebar}>
        <View style={styles.brand}>
          <View style={styles.brandIcon}><Ionicons name="home" size={19} color="#fff" /></View>
          <Text style={styles.brandName}>FlatFinder</Text>
        </View>
        <Text style={styles.workspace}>YOUR RENTAL JOURNEY</Text>
        <View style={styles.desktopLinks}>{routes.map(renderItem)}</View>
        <View style={styles.account}>
          <View style={styles.accountAvatar}><Ionicons name="person" size={16} color="#fff" /></View>
          <View>
            <Text style={styles.accountName}>Renter account</Text>
            <Text style={styles.accountState}>Account active</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View pointerEvents="box-none" style={[styles.mobileDock, { height: 78 + insets.bottom }]}>
      <View
        style={[
          styles.mobileGlass,
          {
            width: barWidth,
            bottom: Math.max(insets.bottom, 8),
            backgroundColor: dark ? "rgba(16,29,43,0.42)" : "rgba(255,255,255,0.48)",
            borderColor: dark ? "rgba(255,255,255,0.32)" : "rgba(23,50,77,0.18)",
          },
        ]}
      >
        <BlurView intensity={52} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
        <View
          pointerEvents="none"
          style={[
            styles.glassTint,
            { backgroundColor: dark ? "rgba(11,17,26,0.28)" : "rgba(255,255,255,0.34)" },
          ]}
        />
        <View pointerEvents="none" style={styles.glassReflection} />
        <Animated.View style={[styles.activeIndicator, indicatorStyle]} />
        <View style={styles.mobileItems}>{routes.map(renderItem)}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mobileDock: {
    width: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
    backgroundColor: "transparent",
  },
  mobileGlass: {
    position: "absolute",
    height: 64,
    alignSelf: "center",
    borderRadius: 34,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    borderWidth: 1,
    shadowColor: "#07111C",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 14,
  },
  glassTint: { ...StyleSheet.absoluteFillObject },
  glassReflection: {
    position: "absolute",
    top: 1,
    left: 18,
    right: 18,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  activeIndicator: {
    position: "absolute",
    left: 6,
    top: 5,
    height: 52,
    borderRadius: 28,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.38,
    shadowRadius: 8,
    elevation: 5,
  },
  mobileItems: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
  },
  mobileItem: { flex: 1, height: 54, alignItems: "center", justifyContent: "center", zIndex: 1 },
  pressed: { opacity: 0.74 },
  desktopSidebar: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: 220,
    paddingHorizontal: 16,
    paddingTop: 28,
    backgroundColor: colors.primaryDark,
    zIndex: 20,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 8 },
  brandIcon: { width: 36, height: 36, borderRadius: 10,   backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  brandName: { color: "#fff", fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  workspace: { color: "#92A8BC", fontSize: 10, fontWeight: "800", letterSpacing: 1.15, marginTop: 34, marginBottom: 10, paddingHorizontal: 8 },
  desktopLinks: { gap: 4 },
  desktopLink: { height: 46, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 9, paddingHorizontal: 12 },
  desktopLinkActive: { backgroundColor: colors.primaryLight },
  desktopLabel: { color: "#B9C9D8", fontSize: 13, fontWeight: "700" },
  desktopLabelActive: { color: "#fff" },
  account: { position: "absolute", bottom: 20, left: 16, right: 16, flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.12)", paddingTop: 14 },
  accountAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  accountName: { color: "#fff", fontSize: 11, fontWeight: "800" },
  accountState: { color: "#92A8BC", fontSize: 10, marginTop: 3 },
});
