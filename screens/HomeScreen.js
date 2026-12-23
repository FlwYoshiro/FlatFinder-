import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, FlatList,
  StatusBar, ActivityIndicator, StyleSheet, Modal, TextInput, useWindowDimensions, useColorScheme,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { auth } from "../config/firebase";
import { subscribeToSaved, toggleSaved } from "../services/firestoreService";
import { subscribeToLiveListings } from "../services/liveListingsService";
import { showAlert } from "../helpers/showAlert";
import { SearchBar } from "../components/SearchBar";
import { ListingCard } from "../components/ListingCard";
import { ListingImage } from "../components/ListingImage";
import { OfflineBanner } from "../components/OfflineBanner";
import { CategoryChips } from "../components/ui/CategoryChips";
import { DistrictPicker } from "../components/ui/DistrictPicker";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { sortByProximity, formatDistance } from "../algorithms/haversine";
import { searchAndRank } from "../algorithms/searchRanking";
import { dealScore } from "../ml/ensemblePredictor";
import { RecommendationEngine } from "../ml/recommendationEngine";
import { matchesCategory } from "../config/propertyTypes";
import { listingMatchesDistrict } from "../helpers/districtMatch";
import { colors, spacing, radius, typography, shadows } from "../theme";

function RecommendationStrip({ recommendations, onPress }) {
  if (!recommendations?.length) return null;
  return (
    <View style={styles.recSection}>
      <View style={styles.sectionHeading}>
        <View>
          <Text style={styles.recTitle}>Recommended for you</Text>
          <Text style={styles.sectionSub}>Homes worth a closer look</Text>
        </View>
        <Ionicons name="sparkles" size={18} color={colors.accent} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {recommendations.map((item) => (
          <TouchableOpacity key={item.id} style={[styles.recCard, shadows.card]} onPress={() => onPress(item.id)} activeOpacity={0.92}>
            <View style={styles.recImageWrap}>
              <ListingImage listing={item} style={styles.recImage} />
              <View style={styles.recPricePill}><Text style={styles.recPriceText}>Rs. {Number(item.price).toLocaleString()}/mo</Text></View>
            </View>
            <View style={styles.recCardBody}>
              <Text style={styles.recCardTitle} numberOfLines={1}>{item.title}</Text>
              <Text style={styles.recCardSub} numberOfLines={1}>{item.district || item.city}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

export default function HomeScreen({ navigation }) {
  const { width } = useWindowDimensions();
  const dark = useColorScheme() === "dark";
  const numColumns = width >= 1000 ? 3 : 2;
  const isOnline = useNetworkStatus();
  const [listings, setListings] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [activeCategory, setActiveCategory] = useState("all");
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [nearMe, setNearMe] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [liveCount, setLiveCount] = useState(0);
  const [maxPrice, setMaxPrice] = useState("");
  const [minRooms, setMinRooms] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  const recEngine = useRef(new RecommendationEngine());
  const uid = auth.currentUser?.uid;

  useEffect(() => {
    const unsubListings = subscribeToLiveListings((data) => {
      setListings(data || []);
      setLiveCount((data || []).filter((l) => l.isLive).length);
      setLoading(false);
    }, { maxResults: 200, includeSamples: false });

    const loadingCap = setTimeout(() => setLoading(false), 5000);

    let unsubSaved = () => {};
    if (uid) unsubSaved = subscribeToSaved(uid, setSavedIds);
    return () => {
      clearTimeout(loadingCap);
      unsubListings();
      unsubSaved();
    };
  }, [uid]);

  useEffect(() => {
    const saved = listings.filter((l) => savedIds.includes(l.id));
    recEngine.current.load(listings, saved);
    setRecommendations(
      saved.length > 0 ? recEngine.current.recommend(6) : recEngine.current.popularFallback(6)
    );
  }, [listings, savedIds]);

  const searchedListings = useMemo(() => {
    const q = search.trim();
    if (!q) return listings;
    return searchAndRank(listings, q);
  }, [listings, search]);

  const filteredListings = useMemo(() => {
    let list = searchedListings.filter((l) => matchesCategory(l, activeCategory));
    if (selectedDistrict?.name) {
      list = list.filter((l) => listingMatchesDistrict(l, selectedDistrict));
    }
    const priceLimit = Number(maxPrice);
    if (Number.isFinite(priceLimit) && priceLimit > 0) {
      list = list.filter((l) => Number(l.price) <= priceLimit);
    }
    const roomLimit = Number(minRooms);
    if (Number.isFinite(roomLimit) && roomLimit > 0) {
      list = list.filter((l) => Number(l.rooms || 0) >= roomLimit);
    }
    if (sortBy === "price-low") {
      list = [...list].sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    } else if (sortBy === "price-high") {
      list = [...list].sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    } else if (sortBy === "rooms") {
      list = [...list].sort((a, b) => Number(b.rooms || 0) - Number(a.rooms || 0));
    }
    if (nearMe && userLocation) {
      list = sortByProximity(list, userLocation.lat, userLocation.lng);
    }
    return list;
  }, [searchedListings, activeCategory, selectedDistrict, nearMe, userLocation, maxPrice, minRooms, sortBy]);

  const handleNearMeToggle = useCallback(async () => {
    if (nearMe) { setNearMe(false); return; }
    setLocationLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        showAlert("Permission denied", "Enable location for Near Me.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setNearMe(true);
    } catch {
      showAlert("Location error", "Could not get your location.");
    } finally {
      setLocationLoading(false);
    }
  }, [nearMe]);

  const handleSaveToggle = useCallback(async (listingId, currentlySaved) => {
    if (!uid) return showAlert("Sign in required", "Please sign in to save listings.");
    await toggleSaved(uid, listingId, currentlySaved);
  }, [uid]);

  return (
    <View style={styles.screen}>
      <StatusBar
        barStyle={dark ? "light-content" : "dark-content"}
        backgroundColor={colors.background}
      />
      {!isOnline && <OfflineBanner />}

      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.greetingSmall}>WELCOME TO FLATFINDER</Text>
            <Text style={styles.greeting}>Find your next home</Text>
            <View style={styles.locationLabel}>
              <Ionicons name="location" size={14} color={colors.primary} />
              <Text style={styles.greetingSub}>Explore verified homes across Nepal</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.profileButton}
            onPress={() => navigation.navigate(uid ? "Notifications" : "Login")}
            accessibilityRole="button"
            accessibilityLabel="Open messages"
          >
            <Ionicons name="notifications-outline" size={21} color={colors.primary} />
          </TouchableOpacity>
        </View>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          onFilterPress={() => setFilterOpen(true)}
        />
        <CategoryChips selected={activeCategory} onSelect={setActiveCategory} />
        <View style={styles.resultRow}>
          <Text style={styles.resultCount}>
            {filteredListings.length} results · {liveCount} live
          </Text>
          <TouchableOpacity onPress={handleNearMeToggle} disabled={locationLoading}>
            <Text style={[styles.nearMe, nearMe && styles.nearMeActive]}>
              {locationLoading ? "…" : nearMe ? "Nearest ✓" : "Near me"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : (
        <FlatList
          data={filteredListings}
          numColumns={numColumns}
          columnWrapperStyle={styles.gridRow}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <>
              {!search.trim() ? <RecommendationStrip
                recommendations={recommendations}
                onPress={(id) => {
                  const item = recommendations.find((r) => r.id === id);
                  navigation.navigate("ListingDetail", {
                    listingId: id,
                    listingPreview: item?.isSample ? item : undefined,
                  });
                }}
              /> : null}
              <View style={styles.exploreHeading}>
                <View>
                  <Text style={styles.exploreTitle}>{search.trim() ? "Search results" : "Explore properties"}</Text>
                  <Text style={styles.sectionSub}>{filteredListings.length} homes available to explore</Text>
                </View>
                <TouchableOpacity style={styles.mapShortcut} onPress={() => navigation.navigate("Maps")}>
                  <Ionicons name="map-outline" size={17} color={colors.primary} />
                </TouchableOpacity>
              </View>
            </>
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="home-outline" size={34} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No homes match these filters</Text>
              <Text style={styles.empty}>Try another area or adjust your filters.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const deal = dealScore(item);
            return (
              <View style={[styles.gridItem, { width: `${100 / numColumns - 2}%` }]}>
                <ListingCard
                  item={item}
                  isSaved={savedIds.includes(item.id)}
                  onSaveToggle={handleSaveToggle}
                  onPress={() => navigation.navigate("ListingDetail", {
                    listingId: item.id,
                    listingPreview: item.isSample ? item : undefined,
                  })}
                  dealBadge={deal?.label}
                  distanceLabel={nearMe && item.distanceKm != null ? formatDistance(item.distanceKm) : null}
                />
              </View>
            );
          }}
        />
      )}

      <Modal visible={filterOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, shadows.elevated]}>
            <Text style={styles.modalTitle}>Filter by destination</Text>
            <DistrictPicker
              value={selectedDistrict?.name}
              onChange={(d) => setSelectedDistrict(d)}
            />
            <View style={styles.filterRow}>
              <View style={styles.filterField}>
                <Text style={styles.filterLabel}>Max rent / month</Text>
                <TextInput
                  value={maxPrice}
                  onChangeText={(v) => setMaxPrice(v.replace(/[^0-9]/g, ""))}
                  keyboardType="number-pad"
                  placeholder="No limit"
                  placeholderTextColor={colors.textMuted}
                  style={styles.filterInput}
                />
              </View>
              <View style={styles.filterField}>
                <Text style={styles.filterLabel}>Minimum rooms</Text>
                <TextInput
                  value={minRooms}
                  onChangeText={(v) => setMinRooms(v.replace(/[^0-9]/g, ""))}
                  keyboardType="number-pad"
                  placeholder="Any"
                  placeholderTextColor={colors.textMuted}
                  style={styles.filterInput}
                />
              </View>
            </View>
            <Text style={styles.filterLabel}>Sort by</Text>
            <View style={styles.sortRow}>
              {[
                ["newest", "Newest"],
                ["price-low", "Lowest rent"],
                ["price-high", "Highest rent"],
                ["rooms", "Most rooms"],
              ].map(([value, label]) => (
                <TouchableOpacity
                  key={value}
                  style={[styles.sortChip, sortBy === value && styles.sortChipActive]}
                  onPress={() => setSortBy(value)}
                >
                  <Text style={[styles.sortText, sortBy === value && styles.sortTextActive]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={() => {
                setSelectedDistrict(null);
                setMaxPrice("");
                setMinRooms("");
                setSortBy("newest");
                setFilterOpen(false);
              }}
            >
              <Text style={styles.clearText}>Clear district filter</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.applyBtn} onPress={() => setFilterOpen(false)}>
              <Text style={styles.applyText}>Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingTop: 20,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  headerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.md },
  greetingSmall: { ...typography.label, color: colors.textMuted, fontSize: 9, letterSpacing: 1.2 },
  greeting: { ...typography.hero, color: colors.text, fontSize: 24, marginTop: 3 },
  locationLabel: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  greetingSub: { fontSize: 11, color: colors.textSecondary, fontWeight: "600" },
  profileButton: { width: 44, height: 44, borderRadius: 15, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  notificationDot: { position: "absolute", top: 9, right: 9, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  resultRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8, marginBottom: 4 },
  resultCount: { fontSize: 13, color: colors.textSecondary, fontWeight: "600" },
  nearMe: { fontSize: 13, color: colors.primary, fontWeight: "700" },
  nearMeActive: { color: colors.text },
  list: { paddingHorizontal: spacing.md, paddingBottom: 104, flexGrow: 1 },
  gridRow: { justifyContent: "space-between", gap: 10 },
  gridItem: { flexGrow: 0 },
  emptyState: { alignItems: "center", paddingVertical: 36, paddingHorizontal: 20, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  emptyTitle: { color: colors.text, fontSize: 15, fontWeight: "800", marginTop: 10 },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 6, paddingHorizontal: 24, fontSize: 12 },
  recSection: { marginBottom: 16 },
  sectionHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  recTitle: { ...typography.h2, color: colors.text },
  sectionSub: { fontSize: 11, color: colors.textMuted, marginTop: 3 },
  recCard: {
    width: 224, marginRight: 12, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: "hidden",
  },
  recImageWrap: { height: 138, position: "relative" },
  recImage: { width: "100%", height: "100%" },
  recPricePill: { position: "absolute", bottom: 9, left: 9, backgroundColor: "rgba(15,30,44,0.9)", borderRadius: radius.full, paddingHorizontal: 9, paddingVertical: 6 },
  recPriceText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  recCardBody: { paddingHorizontal: 11, paddingVertical: 10 },
  recCardTitle: { fontWeight: "800", fontSize: 13, color: colors.text },
  recCardSub: { fontSize: 11, color: colors.textSecondary, marginTop: 3 },
  exploreHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12, marginTop: 3 },
  exploreTitle: { ...typography.h2, color: colors.text },
  mapShortcut: { width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryMuted },
  modalOverlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" },
  modalSheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg },
  modalTitle: { ...typography.h2, marginBottom: spacing.md },
  filterRow: { flexDirection: "row", gap: 10, marginTop: spacing.sm },
  filterField: { flex: 1 },
  filterLabel: { fontSize: 12, fontWeight: "700", color: colors.textSecondary, marginBottom: 6 },
  filterInput: {
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  sortRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  sortChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  sortChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  sortText: { fontSize: 12, color: colors.textSecondary, fontWeight: "700" },
  sortTextActive: { color: colors.onPrimary },
  clearBtn: { marginTop: spacing.md, alignItems: "center" },
  clearText: { color: colors.accent, fontWeight: "600" },
  applyBtn: { backgroundColor: colors.primary, borderRadius: radius.md, padding: 16, alignItems: "center", marginTop: spacing.md },
  applyText: { color: colors.onPrimary, fontWeight: "800", fontSize: 16 },
});
