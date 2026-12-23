import { useEffect, useState, useMemo, useCallback } from "react";
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, Linking, ScrollView,
} from "react-native";
import { subscribeToLiveListings } from "../services/liveListingsService";
import {
  getAllDistrictRentAnalytics,
  buildDistrictAnalyticsFromListings,
} from "../services/districtAnalyticsService";
import { MapDistrictSlider } from "../components/maps/MapDistrictSlider";
import { MapPropertyTypeSlider } from "../components/maps/MapPropertyTypeSlider";
import { PropertyMapSlider } from "../components/charts/PropertyMapSlider";
import { listingMatchesDistrict } from "../helpers/districtMatch";
import { matchesCategory } from "../config/propertyTypes";
import { colors, radius, spacing, typography, shadows } from "../theme";

export default function MapsScreen({ navigation, route }) {
  const [listings, setListings] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [liveCount, setLiveCount] = useState(0);
  const [selectedDistrictId, setSelectedDistrictId] = useState(null);
  const [selectedPropertyType, setSelectedPropertyType] = useState(null);

  useEffect(() => {
    getAllDistrictRentAnalytics().then(setDistricts);
    const focusId = route.params?.focusDistrictId;
    if (focusId) setSelectedDistrictId(focusId);
  }, [route.params?.focusDistrictId]);

  useEffect(() => {
    const unsub = subscribeToLiveListings((data) => {
      setListings(data);
      setLiveCount(data.filter((l) => l.isLive).length);
      setDistricts(buildDistrictAnalyticsFromListings(data));
      setLoading(false);
    }, { maxResults: 200 });
    return unsub;
  }, []);

  const selectedDistrict = useMemo(
    () => districts.find((d) => d.id === selectedDistrictId) ?? null,
    [districts, selectedDistrictId]
  );

  const districtListings = useMemo(() => {
    if (!selectedDistrict) return [];
    return listings.filter((l) =>
      listingMatchesDistrict(l, { name: selectedDistrict.district })
    );
  }, [listings, selectedDistrict]);

  const filteredListings = useMemo(() => {
    if (!selectedPropertyType) return districtListings;
    return districtListings.filter((l) =>
      matchesCategory(l, selectedPropertyType.toLowerCase())
    );
  }, [districtListings, selectedPropertyType]);

  const flyToDistrict = useCallback((d) => {
    setSelectedDistrictId(d?.id ?? null);
    setSelectedPropertyType(null);
  }, []);

  const openListing = (item) => {
    navigation.navigate("ListingDetail", {
      listingId: item.id,
      listingPreview: item.isSample ? item : undefined,
    });
  };

  const bookListing = (item) => {
    navigation.navigate("Booking", { listing: item });
  };

  const openInGoogleMaps = (lat, lng, label) => {
    Linking.openURL(
      `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>Nepal rent map</Text>
        <Text style={styles.subtitle}>
          {districts.length} districts · {listings.length} properties
          {liveCount > 0 ? ` · ${liveCount} live` : ""}
        </Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <MapDistrictSlider
            districts={districts}
            selectedId={selectedDistrictId}
            onSelect={flyToDistrict}
          />

          {!selectedDistrict && (
            <Text style={styles.hint}>Select a district — Kathmandu, Pokhara, Lalitpur…</Text>
          )}

          {selectedDistrict && (
            <>
              <MapPropertyTypeSlider
                rentByType={selectedDistrict.rentByType}
                listingsInDistrict={districtListings}
                selectedType={selectedPropertyType}
                onSelect={(type) => setSelectedPropertyType(type)}
              />
              {!selectedPropertyType && (
                <Text style={styles.hint}>Select a property type — Apartment, Villa, Flat, House</Text>
              )}
            </>
          )}

          {selectedDistrict && selectedPropertyType && (
            <>
              <PropertyMapSlider
                listings={filteredListings}
                districtLabel={`${selectedDistrict.district.replace(/ \(.*\)/, "")} · ${selectedPropertyType}`}
                onView={openListing}
                onBook={bookListing}
              />
              {filteredListings.map((item) => (
                <View key={item.id} style={[styles.card, shadows.card]}>
                  <TouchableOpacity style={styles.cardInfo} onPress={() => openListing(item)}>
                    <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.cardMeta}>
                      Rs.{item.price?.toLocaleString()}/mo · {item.type}
                      {item.isLive ? " · LIVE" : ""}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.bookBtn} onPress={() => bookListing(item)}>
                    <Text style={styles.bookBtnText}>Book</Text>
                  </TouchableOpacity>
                  {item.latitude != null && (
                    <TouchableOpacity
                      style={styles.mapBtn}
                      onPress={() => openInGoogleMaps(item.latitude, item.longitude, item.title)}
                    >
                      <Text style={styles.mapBtnText}>Map</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}
              {filteredListings.length === 0 && (
                <Text style={styles.empty}>
                  No {selectedPropertyType} in {selectedDistrict.district} yet
                </Text>
              )}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingTop: 56,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { ...typography.hero, fontSize: 24, color: colors.text },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  scroll: { paddingBottom: 48, paddingTop: spacing.md },
  hint: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: "center",
    padding: spacing.md,
    fontWeight: "600",
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
  },
  cardInfo: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  cardMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  bookBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
    marginRight: 6,
  },
  bookBtnText: { color: colors.onPrimary, fontWeight: "800", fontSize: 12 },
  mapBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  mapBtnText: { color: colors.onPrimary, fontWeight: "800", fontSize: 12 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 200 },
  empty: { textAlign: "center", color: colors.textMuted, margin: spacing.lg },
});
