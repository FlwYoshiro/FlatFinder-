import { Platform } from "react-native";

/** ML API base URL — use machine IP for physical device testing */
const DEV_HOST = Platform.OS === "android" ? "10.0.2.2" : "localhost";

export const API_BASE_URL = `http://${DEV_HOST}:8000`;

export const API_ENDPOINTS = {
  health: "/health",
  predict: "/ml/predict",
  metrics: "/ml/metrics",
  dynamicPrice: "/pricing/dynamic",
  bookingQuote: "/booking/quote",
  analyticsSummary: "/analytics/summary",
};
