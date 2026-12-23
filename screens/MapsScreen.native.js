import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  View, Text, StyleSheet, ActivityIndicator, TouchableOpacity,
  Platform, ScrollView,
} from "react-native";
import MapView, { Marker, Callout, Circle } from "react-native-maps";
import * as Location from "expo-location";
import { sortByProximity, kNearestListings, formatDistance } from "../algorithms/haversine";
import { showAlert } from "../helpers/showAlert";
import {
  normalizeListingCoords,
  NEPAL_MAP_REGION,
  regionForDistrict,
  listingsInDistrict,
} from "../services/mapDataService";
import { subscribeToLiveListings } from "../services/liveListingsService";
import {
  getAllDistrictRentAnalytics,
  buildDistrictAnalyticsFromListings,
} from "../services/districtAnalyticsService";
import { MapDistrictSlider } from "../components/maps/MapDistrictSlider";
import { MapPropertyTypeSlider } from "../components/maps/MapPropertyTypeSlider";
import { PropertyMapSlider } from "../components/charts/PropertyMapSlider";
import { RentTypeBreakdown } from "../components/charts/RentTypeBreakdown";
import { normalizeListingType, matchesCategory } from "../config/propertyTypes";
import { colors, radius, spacing, typography } from "../theme";

const RADIUS_OPTIONS = [1, 3, 5, 10, 25];
const BOTTOM_PANEL_DISTRICT = 120;
const BOTTOM_PANEL_TYPES = 220;
const BOTTOM_PANEL_LISTINGS = 380;

export default function MapsScreen({ navigation, route }) {
  const [listings, setListings] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [liveCount, setLiveCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState(null);
  const [locationGranted, setLocationGranted] = useState(false);
  const [activeRadius, setActiveRadius] = useState(null);
  const [nearestId, setNearestId] = useState(null);
  const [selectedDistrictId, setSelectedDistrictId] = useState(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState(null);
  const [selectedPropertyType, setSelectedPropertyType] = useState(null);
  const [mapMode, setMapMode] = useState("both");

  const mapRef = useRef(null);
  const mapReady = useRef(false);
  const pendingFocus = useRef(null);

  useEffect(() => {
    getAllDistrictRentAnalytics().then(setDistricts);
    const unsub = subscribeToLiveListings((data) => {
      const withCoords = data
        .map(normalizeListingCoords)
        .filter((l) => l.latitude != null && l.longitude != null);
      setListings(withCoords);
      setLiveCount(data.filter((l) => l.isLive).length);
      setDistricts(buildDistrictAnalyticsFromListings(data));
      setLoading(false);
    }, { maxResults: 200 });
    return unsub;
  }, []);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      setLocationGranted(true);
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    })();
  }, []);

  const selectedDistrict = useMemo(
    () => districts.find((d) => d.id === selectedDistrictId) ?? null,
    [districts, selectedDistrictId]
  );

  useEffect(() => {
    const { focusLatitude, focusLongitude, focusDistrictId } = route.params ?? {};
    if (focusDistrictId) {
      setSelectedDistrictId(focusDistrictId);
      const d = districts.find((x) => x.id === focusDistrictId);
      if (d && mapReady.current) {
        mapRef.current?.animateToRegion(regionForDistrict(d), 600);
      }
      return;
    }
    if (focusLatitude == null || focusLongitude == null) return;
    const region = {
      latitude: focusLatitude,
      longitude: focusLongitude,
      latitudeDelta: 0.08,
      longitudeDelta: 0.08,
    };
    if (mapReady.current && mapRef.current) mapRef.current.animateToRegion(region, 600);
    else pendingFocus.current = region;
  }, [route.params, districts]);

  const handleMapReady = () => {
    mapReady.current = true;
    if (pendingFocus.current && mapRef.current) {
      mapRef.current.animateToRegion(pendingFocus.current, 600);
      pendingFocus.current = null;
    }
  };

  const flyToDistrict = useCallback((d) => {
    if (!d) {
      setSelectedDistrictId(null);
      setSelectedPropertyId(null);
      setSelectedPropertyType(null);
      mapRef.current?.animateToRegion(NEPAL_MAP_REGION, 600);
      return;
    }
    setSelectedDistrictId(d.id);
    setSelectedPropertyId(null);
    setSelectedPropertyType(null);
    mapRef.current?.animateToRegion(regionForDistrict(d), 700);
  }, []);

  const focusProperty = useCallback((listing) => {
    if (!listing?.latitude || !listing?.longitude) return;
    setSelectedPropertyId(listing.id);
    mapRef.current?.animateToRegion(
      {
        latitude: listing.latitude,
        longitude: listing.longitude,
        latitudeDelta: 0.04,
        longitudeDelta: 0.04,
      },
      500
    );
  }, []);

  const baseListings = useMemo(() => {
    if (selectedDistrict) {
      return listingsInDistrict(listings, selectedDistrict.district);
    }
    return listings;
  }, [listings, selectedDistrict]);

  const displayedPropertyListings = useMemo(() => {
    let pool = baseListings;
    if (selectedPropertyType) {
      pool = pool.filter((l) =>
        matchesCategory(l, selectedPropertyType.toLowerCase())
      );
    }
    if (activeRadius && userLocation) {
      pool = sortByProximity(pool, userLocation.lat, userLocation.lng, activeRadius);
    }
    return pool;
  }, [baseListings, activeRadius, userLocation, selectedPropertyType]);

  const handleFindNearest = useCallback(() => {
    if (!userLocation) {
      showAlert("No location", "Enable location to find nearest property.");
      return;
    }
    if (!displayedPropertyListings.length) {
      showAlert("No listings", "No properties with map coordinates in this area.");
      return;
    }
    const nearest = kNearestListings(
      displayedPropertyListings,
      userLocation.lat,
      userLocation.lng,
      1
    )[0];
    if (!nearest) return;
    setNearestId(nearest.id);
    focusProperty(nearest);
  }, [userLocation, displayedPropertyListings, focusProperty]);

  const visibleDistricts = useMemo(() => {
    if (selectedDistrict) return districts.filter((d) => d.id === selectedDistrictId);
    return districts;
  }, [districts, selectedDistrict, selectedDistrictId]);

  const openListing = (item) => {
    navigation.navigate("ListingDetail", {
      listingId: item.id,
      listingPreview: item.isSample ? item : undefined,
    });
  };

  const bookListing = (item) => {
    navigation.navigate("Booking", { listing: item });
  };

  const showProperties = mapMode === "properties" || mapMode === "both";
  const showDistricts = mapMode === "districts" || mapMode === "both";
  const mapBottomPadding = selectedPropertyType
    ? BOTTOM_PANEL_LISTINGS
    : selectedDistrict
      ? BOTTOM_PANEL_TYPES
      : BOTTOM_PANEL_DISTRICT;

  const formatDistrictRentLabel = (d) => {
    if (!d?.rentByType?.length) return `Rs.${Math.round((d?.avgRent || 0) / 1000)}k`;
    const top = [...d.rentByType].sort((a, b) => b.avgRent - a.avgRent)[0];
    return `${normalizeListingType(top.type).slice(0, 1)}${Math.round(top.avgRent / 1000)}k+`;
  };

  return (
    <View style={styles.screen}>
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <>
          <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={NEPAL_MAP_REGION}
            showsUserLocation={locationGranted}
            showsMyLocationButton={locationGranted}
            onMapReady={handleMapReady}
            mapPadding={{ top: 140, bottom: mapBottomPadding, left: 12, right: 12 }}
          >
            {activeRadius && userLocation && (
              <Circle
                center={{ latitude: userLocation.lat, longitude: userLocation.lng }}
                radius={activeRadius * 1000}
                strokeColor="rgba(29,185,84,0.6)"
                fillColor="rgba(29,185,84,0.08)"
                strokeWidth={2}
              />
            )}

            {showDistricts &&
              visibleDistricts.map((d) => (
                <Marker
                  key={`district-${d.id}`}
                  coordinate={{ latitude: d.lat, longitude: d.lng }}
                  anchor={{ x: 0.5, y: 1 }}
                  onPress={() => flyToDistrict(d)}
                >
                  <View style={[styles.districtMarker, d.hasListings && styles.districtMarkerActive]}>
                    <Text
                      style={[
                        styles.districtMarkerZone,
                        d.hasListings && styles.districtMarkerZoneActive,
                      ]}
                      numberOfLines={1}
                    >
                      {d.district.replace(/ \(.*\)/, "").slice(0, 10)}
                    </Text>
                    <Text
                      style={[
                        styles.districtMarkerRent,
                        d.hasListings && styles.districtMarkerRentActive,
                      ]}
                    >
                      {formatDistrictRentLabel(d)}
                    </Text>
                  </View>
                  <Callout onPress={() => flyToDistrict(d)}>
                    <View style={styles.callout}>
                      <Text style={styles.calloutTitle}>{d.district}</Text>
                      <Text style={styles.calloutMeta}>{d.zone} · {d.listingCount} listings</Text>
                      <Text style={styles.calloutPrice}>
                        Overall Rs.{d.avgRent?.toLocaleString()}/mo
                      </Text>
                      {d.rentByType?.length > 0 && (
                        <RentTypeBreakdown rentByType={d.rentByType} compact />
                      )}
                      <Text style={styles.calloutDist}>
                        {d.hasListings ? "Live market data" : "AI predicted by type"}
                      </Text>
                      <Text style={styles.calloutTap}>Tap to explore properties →</Text>
                    </View>
                  </Callout>
                </Marker>
              ))}

            {showProperties &&
              displayedPropertyListings.map((listing) => {
                const distKm = userLocation
                  ? sortByProximity([listing], userLocation.lat, userLocation.lng)[0]?.distanceKm
                  : null;
                const dist = distKm != null ? formatDistance(distKm) : null;
                const isNearest = listing.id === nearestId;
                const isSelected = listing.id === selectedPropertyId;
                const type = normalizeListingType(listing.type);
                return (
                  <Marker
                    key={listing.id}
                    coordinate={{ latitude: listing.latitude, longitude: listing.longitude }}
                    pinColor={isNearest || isSelected ? colors.accent : colors.primary}
                    onPress={() => focusProperty(listing)}
                  >
                    <Callout>
                      <View style={styles.callout}>
                        <Text style={styles.calloutTitle} numberOfLines={1}>
                          {isNearest ? "📍 Nearest — " : ""}
                          {listing.title}
                        </Text>
                        <Text style={styles.calloutMeta}>
                          {listing.district || listing.address} · {type}
                        </Text>
                        <Text style={styles.calloutPrice}>
                          Rs.{listing.price?.toLocaleString()}/mo
                          {listing.isLive ? " · LIVE" : ""}
                        </Text>
                        {dist && <Text style={styles.calloutDist}>{dist} away</Text>}
                        <TouchableOpacity
                          style={styles.calloutBookBtn}
                          onPress={() => bookListing(listing)}
                        >
                          <Text style={styles.calloutBookText}>Book stay →</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => openListing(listing)}>
                          <Text style={styles.calloutTap}>View details</Text>
                        </TouchableOpacity>
                      </View>
                    </Callout>
                  </Marker>
                );
              })}
          </MapView>

          <View style={styles.topOverlay}>
            <View style={styles.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.mapTitle}>Nepal rent map</Text>
                <Text style={styles.mapSub}>
                  {districts.length} zones · {listings.length} pins
                  {liveCount > 0 ? ` · ${liveCount} live` : ""}
                </Text>
              </View>
              {liveCount > 0 && (
                <View style={styles.livePill}>
                  <Text style={styles.livePillText}>LIVE</Text>
                </View>
              )}
            </View>
            <View style={styles.modeRow}>
              {["both", "districts", "properties"].map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.modePill, mapMode === m && styles.modePillActive]}
                  onPress={() => setMapMode(m)}
                >
                  <Text style={[styles.modeText, mapMode === m && styles.modeTextActive]}>
                    {m === "both" ? "All" : m === "districts" ? "Rent zones" : "Listings"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.radiusScroll}>
              <TouchableOpacity
                style={[styles.radiusPill, !selectedDistrictId && styles.radiusPillActive]}
                onPress={() => flyToDistrict(null)}
              >
                <Text style={[styles.radiusText, !selectedDistrictId && styles.radiusTextActive]}>
                  All Nepal
                </Text>
              </TouchableOpacity>
              {RADIUS_OPTIONS.map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.radiusPill, activeRadius === r && styles.radiusPillActive]}
                  onPress={() => setActiveRadius(activeRadius === r ? null : r)}
                >
                  <Text style={[styles.radiusText, activeRadius === r && styles.radiusTextActive]}>
                    {r} km
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity style={styles.nearestBtn} onPress={handleFindNearest}>
                <Text style={styles.nearestBtnText}>Nearest</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          <View
            style={[
              styles.bottomPanel,
              selectedDistrict && styles.bottomPanelTypes,
              selectedPropertyType && styles.bottomPanelListings,
            ]}
          >
            <MapDistrictSlider
              districts={districts}
              selectedId={selectedDistrictId}
              onSelect={flyToDistrict}
            />

            {selectedDistrict && (
              <MapPropertyTypeSlider
                rentByType={selectedDistrict.rentByType}
                listingsInDistrict={baseListings}
                selectedType={selectedPropertyType}
                onSelect={(type) => {
                  setSelectedPropertyType(type);
                  setSelectedPropertyId(null);
                }}
              />
            )}

            {selectedDistrict && selectedPropertyType && (
              <PropertyMapSlider
                listings={displayedPropertyListings}
                selectedId={selectedPropertyId}
                districtLabel={`${selectedDistrict.district.replace(/ \(.*\)/, "")} · ${selectedPropertyType}`}
                onSelect={focusProperty}
                onView={openListing}
                onBook={bookListing}
              />
            )}

            {!selectedDistrict && (
              <Text style={styles.hintText}>↑ Tap Kathmandu, Pokhara, or any district</Text>
            )}
            {selectedDistrict && !selectedPropertyType && (
              <Text style={styles.hintText}>↑ Choose Apartment, Villa, Flat, or House</Text>
            )}
          </View>

          {!loading && selectedPropertyType && displayedPropertyListings.length === 0 && (
            <View style={styles.emptyOverlay} pointerEvents="none">
              <Text style={styles.emptyText}>
                No {selectedPropertyType} listings in {selectedDistrict?.district} yet
              </Text>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  map: { flex: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  topOverlay: {
    position: "absolute",
    top: Platform.OS === "ios" ? 52 : 12,
    left: 12,
    right: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 12,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  titleRow: { flexDirection: "row", alignItems: "flex-start" },
  mapTitle: { ...typography.h2, color: colors.text },
  mapSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  livePill: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  livePillText: { color: colors.onPrimary, fontSize: 10, fontWeight: "800" },
  modeRow: { flexDirection: "row", gap: 6, marginTop: 10 },
  modePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.background,
  },
  modePillActive: { backgroundColor: colors.primary },
  modeText: { fontSize: 11, fontWeight: "700", color: colors.text },
  modeTextActive: { color: colors.onPrimary },
  radiusScroll: { marginTop: 10, flexGrow: 0 },
  radiusPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 6,
    backgroundColor: colors.background,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  radiusPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  radiusText: { fontSize: 11, fontWeight: "700", color: colors.text },
  radiusTextActive: { color: colors.onPrimary },
  nearestBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    marginRight: 4,
  },
  nearestBtnText: { fontSize: 11, fontWeight: "800", color: colors.onPrimary },
  districtMarker: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: radius.sm,
    minWidth: 56,
    alignItems: "center",
  },
  districtMarkerActive: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  districtMarkerZone: { fontSize: 8, fontWeight: "700", color: colors.textMuted },
  districtMarkerZoneActive: { color: colors.onPrimary },
  districtMarkerRent: { fontSize: 11, fontWeight: "800", color: colors.primary },
  districtMarkerRentActive: { color: colors.onPrimary },
  callout: { width: 240, padding: 10 },
  calloutTitle: { fontSize: 14, fontWeight: "800", color: colors.text, marginBottom: 2 },
  calloutMeta: { fontSize: 12, color: colors.textSecondary },
  calloutPrice: { fontSize: 13, fontWeight: "700", color: colors.primary, marginTop: 4 },
  calloutDist: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  calloutBookBtn: {
    marginTop: 8,
    backgroundColor: colors.primary,
    paddingVertical: 8,
    borderRadius: radius.sm,
    alignItems: "center",
  },
  calloutBookText: { color: colors.onPrimary, fontWeight: "800", fontSize: 13 },
  calloutTap: { fontSize: 11, color: colors.primary, marginTop: 6, fontWeight: "600", textAlign: "center" },
  bottomPanel: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    paddingTop: 10,
    paddingBottom: Platform.OS === "ios" ? 28 : 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    maxHeight: BOTTOM_PANEL_DISTRICT,
  },
  bottomPanelTypes: { maxHeight: BOTTOM_PANEL_TYPES },
  bottomPanelListings: { maxHeight: BOTTOM_PANEL_LISTINGS },
  hintText: {
    fontSize: 11,
    color: colors.textMuted,
    textAlign: "center",
    paddingHorizontal: spacing.md,
    paddingTop: 8,
    fontWeight: "600",
  },
  emptyOverlay: {
    position: "absolute",
    bottom: BOTTOM_PANEL_LISTINGS + 16,
    alignSelf: "center",
    backgroundColor: "rgba(15,23,42,0.88)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.md,
    marginHorizontal: 24,
  },
  emptyText: { color: "#fff", fontSize: 12, fontWeight: "600", textAlign: "center" },
});
