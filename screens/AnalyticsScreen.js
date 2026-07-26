import { useEffect, useState, useMemo, useCallback } from "react";
import { View, StyleSheet, ActivityIndicator, RefreshControl, Text } from "react-native";
import { GradientHeader } from "../components/ui/GradientHeader";
import { AnalyticsDashboard } from "../components/analytics/AnalyticsDashboard";
import { getDashboardAnalytics } from "../services/analyticsService";
import { APP_NAME, DATASET_BADGE } from "../config/branding";
import { colors } from "../theme";

export default function AnalyticsScreen({ navigation }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  const [trendMode, setTrendMode] = useState("2026");
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const analytics = await getDashboardAnalytics();
      
      if (!analytics) {
        throw new Error("Failed to load analytics data");
      }
      
      setData(analytics);
      
      if (selectedDistrict && Array.isArray(analytics?.districtChart)) {
        const isValid = analytics.districtChart.some((d) => d?.id === selectedDistrict.id);
        if (!isValid) {
          setSelectedDistrict(null);
        }
      }
    } catch (err) {
      console.warn("[AnalyticsScreen] Load error:", err?.message);
      setError(err?.message || "Failed to load analytics dashboard");
      setData(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDistrict]);

  // Validate selected district when data changes
  useEffect(() => {
    if (Array.isArray(data?.districtChart) && selectedDistrict) {
      const isValid = data.districtChart.some((d) => d?.id === selectedDistrict.id);
      if (!isValid) {
        setSelectedDistrict(null);
      }
    }
  }, [data?.districtChart, selectedDistrict]);

  useEffect(() => {
    load();
  }, [load]);

  // Recovery from error state
  const handleRetry = () => {
    setLoading(true);
    load();
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.screen}>
        <GradientHeader
          title="Analytics"
          subtitle={`${APP_NAME} · ${DATASET_BADGE}`}
        />
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Unable to Load Analytics</Text>
          <Text style={styles.errorText}>{error}</Text>
          <Text style={styles.errorHint}>Please try again or check your connection</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <GradientHeader
        title="Analytics"
        subtitle={`${APP_NAME} · ${DATASET_BADGE}`}
      />
      {data ? (
        <AnalyticsDashboard
          data={data}
          navigation={navigation}
          trendMode={trendMode}
          onTrendModeChange={setTrendMode}
          selectedDistrict={selectedDistrict}
          onSelectDistrict={setSelectedDistrict}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); load(); }}
              tintColor={colors.primary}
            />
          }
        />
      ) : (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>No Data Available</Text>
          <Text style={styles.errorHint}>Pull down to refresh</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
    marginBottom: 8,
    textAlign: "center",
  },
  errorText: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
    marginBottom: 16,
    lineHeight: 18,
  },
  errorHint: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: "center",
  },
});
