import { Appearance } from "react-native";

/** Flat Finder adapts its palette to the device's active light/dark appearance. */
const lightColors = {
  primary: "#17324D",
  primaryDark: "#10263B",
  primaryLight: "#315B7A",
  primaryMuted: "#EAF1F5",
  accent: "#DF8A3B",
  accentBlue: "#2E68A0",
  success: "#197A56",
  warning: "#B7791F",
  danger: "#B93838",
  background: "#F4F6F8",
  surface: "#FFFFFF",
  surfaceElevated: "#FFFFFF",
  border: "#DDE3E8",
  text: "#17212B",
  textSecondary: "#5E6B77",
  textMuted: "#667583",
  overlay: "rgba(16, 38, 59, 0.48)",
  gradientStart: "#17324D",
  gradientEnd: "#315B7A",
  priceTag: "#17324D",
  star: "#D7A83E",
  onPrimary: "#FFFFFF",
};

const darkColors = {
  primary: "#2A77C8",
  primaryDark: "#0D1724",
  primaryLight: "#315274",
  primaryMuted: "#1C3045",
  accent: "#F1A76D",
  accentBlue: "#70B5FF",
  success: "#59D6A5",
  warning: "#F1C36D",
  danger: "#FF8D92",
  background: "#0B111A",
  surface: "#141E2A",
  surfaceElevated: "#1B2735",
  border: "#293748",
  text: "#F4F7FB",
  textSecondary: "#C0CBD7",
  textMuted: "#A6B4C3",
  overlay: "rgba(0, 0, 0, 0.68)",
  gradientStart: "#0B1725",
  gradientEnd: "#1C3854",
  priceTag: "#142536",
  star: "#E7BC67",
  onPrimary: "#FFFFFF",
};

export const colorScheme = Appearance.getColorScheme() === "dark" ? "dark" : "light";
export const colors = colorScheme === "dark" ? darkColors : lightColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const typography = {
  hero: { fontSize: 28, fontWeight: "800", letterSpacing: -0.6 },
  h1: { fontSize: 24, fontWeight: "700", letterSpacing: -0.4 },
  h2: { fontSize: 18, fontWeight: "700" },
  h3: { fontSize: 16, fontWeight: "600" },
  body: { fontSize: 15, fontWeight: "400" },
  caption: { fontSize: 12, fontWeight: "500" },
  label: { fontSize: 11, fontWeight: "700", letterSpacing: 0.8 },
};

export const shadows = {
  card: {
    shadowColor: "#1C1915",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  elevated: {
    shadowColor: "#143D3A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 6,
  },
};
