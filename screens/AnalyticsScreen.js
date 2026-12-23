import { useEffect, useState } from "react";
import { View, StyleSheet, ActivityIndicator, RefreshControl } from "react-native";
import { GradientHeader } from "../components/ui/GradientHeader";
import { AnalyticsDashboard } from "../components/analytics/AnalyticsDashboard";
import { getDashboardAnalytics } from "../services/analyticsService";
import { APP_NAME, DATASET_BADGE } from "../config/branding";
import { colors } from "../theme";
import { showAlert } from "../helpers/showAlert";

export default function AnalyticsScreen({ navigation }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  const [trendMode, setTrendMode] = useState("2026");

  const load = async () => {
    try {
      setData(await getDashboardAnalytics());
    } catch (error) {
      showAlert("Analytics unavailable", error.message || "Could not load live marketplace records.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <GradientHeader
        title="Analytics"
        subtitle={`${APP_NAME} · live platform records only`}
        onBack={() => navigation.goBack()}
      />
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
});
